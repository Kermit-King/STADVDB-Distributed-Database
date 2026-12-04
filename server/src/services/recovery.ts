import type { FastifyBaseLogger } from 'fastify';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import type { NodeId } from '../config/env.js';
import { getNodeConnection } from '../db/pools.js';
import { safeRollback, type TripRow } from './concurrency.js';
import {
  ensureRecoveryAppliedLedger,
  getLatestAppliedState,
  nextEntryVersion,
  PENDING_RECOVERY_STATUS,
  recordRecoveryApplied,
  toRecoveryNodeName,
} from './recoveryBridge.js';

interface PendingEntry extends RowDataPacket {
  logId: number;
  transactionId: string;
  operation: string;
  payload: unknown;
  timestampMs?: string | number | null;
}

interface ParsedPayload {
  row: Record<string, unknown>;
  tripId: number;
  entryVersion: number;
}

const tripFields = ['pickup_date', 'pickup_borough', 'payment_method', 'total_amount', 'trip_distance'] as const;
const batchSize = 50;

function parseRecoveryPayload(rawPayload: unknown): ParsedPayload {
  const payload: unknown = typeof rawPayload === 'string' ? JSON.parse(rawPayload) : rawPayload;
  if (!payload || typeof payload !== 'object') throw new Error('Invalid recovery payload');
  const row = payload as Record<string, unknown>;
  const id = row.trip_id;
  if (typeof id !== 'number' || !Number.isSafeInteger(id) || id < 1) {
    throw new Error('Invalid recovery trip ID');
  }
  const rawVersion = row._version;
  const entryVersion =
    typeof rawVersion === 'number' && Number.isSafeInteger(rawVersion) && rawVersion > 0
      ? rawVersion
      : 0;
  return { row, tripId: id, entryVersion };
}

async function applyTripChange(
  conn: PoolConnection,
  operation: string,
  row: Record<string, unknown>,
  id: number,
) {
  if (operation === 'DELETE') {
    await conn.execute('DELETE FROM trips WHERE trip_id = ?', [id]);
    return;
  }
  if (operation !== 'INSERT' && operation !== 'UPDATE') {
    throw new Error('Unsupported recovery operation');
  }

  const fields = operation === 'INSERT' ? tripFields : tripFields.filter((key) => Object.hasOwn(row, key));
  const values = fields.map((key) => {
    const value = row[key];
    if ((typeof value === 'string' && value.length > 0) || (typeof value === 'number' && Number.isFinite(value))) return value;
    throw new Error(`Invalid recovery value for ${key}`);
  });
  if (!fields.length) throw new Error('Recovery update has no trip fields');

  const [[existing]] = await conn.execute<TripRow[]>(
    'SELECT trip_id, pickup_date, pickup_borough, payment_method, total_amount, trip_distance FROM trips WHERE trip_id = ? FOR UPDATE',
    [id],
  );
  if (operation === 'UPDATE') {
    if (!existing) throw new Error('Recovery update target row is missing');
    await conn.execute(`UPDATE trips SET ${fields.map((field) => `${field} = ?`).join(', ')} WHERE trip_id = ?`, [...values, id]);
  } else if (!existing) {
    await conn.execute(
      'INSERT INTO trips (trip_id, pickup_date, pickup_borough, payment_method, total_amount, trip_distance) VALUES (?, ?, ?, ?, ?, ?)',
      [id, ...values],
    );
  } else if (!fields.every((field) => field === 'total_amount' || field === 'trip_distance'
    ? Number(existing[field]) === Number(row[field])
    : existing[field] === row[field])) {
    throw new Error('Recovery insert conflicts with an existing trip');
  }
}

export async function replayRecovery(sourceNode: NodeId, targetNode: NodeId, logger: FastifyBaseLogger) {
  let source: PoolConnection | null = null;
  let target: PoolConnection | null = null;
  let syncedCount = 0;
  let skippedCount = 0;
  let logId: number | undefined;
  const pending = [toRecoveryNodeName(targetNode), PENDING_RECOVERY_STATUS];
  try {
    source = await getNodeConnection(sourceNode);
    while (syncedCount + skippedCount < batchSize) {
      await source.query('SET TRANSACTION ISOLATION LEVEL READ COMMITTED');
      await source.beginTransaction();
      const [[entry]] = await source.execute<PendingEntry[]>(
        `SELECT LogID AS logId, TxnID AS transactionId, OperationType AS operation, DataPayload AS payload,
                UNIX_TIMESTAMP(\`Timestamp\`) * 1000 AS timestampMs
         FROM Recovery_Log WHERE TargetNodeID = ? AND Status = ? ORDER BY LogID LIMIT 1 FOR UPDATE`,
        pending,
      );
      if (!entry) {
        await source.commit();
        return { success: true, syncedCount, skippedCount, hasMore: false };
      }
      logId = entry.logId;
      const { row, tripId, entryVersion } = parseRecoveryPayload(entry.payload);

      if (!target) {
        target = await getNodeConnection(targetNode);
        await ensureRecoveryAppliedLedger(target);
      }
      await target.beginTransaction();
      const key = [sourceNode, entry.logId, entry.transactionId];
      const [[applied]] = await target.execute<RowDataPacket[]>(
        'SELECT LogID FROM Recovery_Applied WHERE SourceNodeID = ? AND LogID = ? AND TxnID = ? FOR UPDATE',
        key,
      );

      let wasSuperseded = false;
      if (!applied) {
        const { latestVersion, latestAppliedAtMs } = await getLatestAppliedState(target, tripId, true);
        const entryTimestampMs = Number(entry.timestampMs ?? 0);
        const supersededByVersion =
          entryVersion > 0 && latestVersion > 0 && entryVersion <= latestVersion;
        const supersededByTimestamp =
          entryVersion === 0 &&
          entryTimestampMs > 0 &&
          ((latestAppliedAtMs > 0 && entryTimestampMs <= latestAppliedAtMs) ||
            (latestVersion > 0 && entryTimestampMs <= latestVersion));

        if (supersededByVersion || supersededByTimestamp) {
          wasSuperseded = true;
          logger.warn(
            {
              sourceNode,
              targetNode,
              logId: entry.logId,
              transactionId: entry.transactionId,
              tripId,
              entryVersion,
              latestVersion,
              entryTimestampMs,
              latestAppliedAtMs,
            },
            'Skipping superseded recovery entry',
          );
          await recordRecoveryApplied(target, {
            sourceNode,
            logId: entry.logId,
            txId: entry.transactionId,
            tripId,
            entryVersion: 0,
          });
        } else {
          await applyTripChange(target, entry.operation, row, tripId);
          const appliedVersion =
            entryVersion > 0 ? entryVersion : nextEntryVersion(latestVersion, entryTimestampMs);
          await recordRecoveryApplied(target, {
            sourceNode,
            logId: entry.logId,
            txId: entry.transactionId,
            tripId,
            entryVersion: appliedVersion,
          });
        }
      }

      // Keep the destination write and its replay receipt atomic across source retries.
      await target.commit();
      await source.execute("UPDATE Recovery_Log SET Status = 'SYNCED' WHERE LogID = ?", [entry.logId]);
      await source.commit();
      if (wasSuperseded) {
        skippedCount++;
      } else {
        syncedCount++;
      }
    }
    const [[remaining]] = await source.execute<RowDataPacket[]>(
      'SELECT LogID FROM Recovery_Log WHERE TargetNodeID = ? AND Status = ? LIMIT 1',
      pending,
    );
    return { success: true, syncedCount, skippedCount, hasMore: Boolean(remaining) };
  } catch (err) {
    const context = { sourceNode, targetNode, logId, syncedCount, skippedCount };
    logger.warn({ ...context, err }, 'Recovery replay stopped');
    await safeRollback(target, logger, context);
    await safeRollback(source, logger, context);
    throw err;
  } finally {
    target?.release();
    source?.release();
  }
}
