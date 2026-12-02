import type { FastifyBaseLogger } from 'fastify';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import type { NodeId } from '../config/env.js';
import { getNodeConnection } from '../db/pools.js';
import { safeRollback, type TripRow } from './concurrency.js';
import { toRecoveryNodeName } from './recoveryBridge.js';

interface PendingEntry extends RowDataPacket {
  logId: number;
  transactionId: string;
  operation: string;
  payload: unknown;
}

const tripFields = ['pickup_date', 'pickup_borough', 'payment_method', 'total_amount', 'trip_distance'] as const;
const pendingStatus = 'COMMITTED_LOCAL_PENDING_RECOVERY';
const batchSize = 50;

async function applyTripChange(conn: PoolConnection, entry: PendingEntry) {
  const payload: unknown = typeof entry.payload === 'string' ? JSON.parse(entry.payload) : entry.payload;
  if (!payload || typeof payload !== 'object') throw new Error('Invalid recovery payload');
  const row = payload as Record<string, unknown>;
  const id = row.trip_id;
  if (typeof id !== 'number' || !Number.isSafeInteger(id) || id < 1) throw new Error('Invalid recovery trip ID');

  if (entry.operation === 'DELETE') {
    await conn.execute('DELETE FROM trips WHERE trip_id = ?', [id]);
    return;
  }
  if (entry.operation !== 'INSERT' && entry.operation !== 'UPDATE') {
    throw new Error('Unsupported recovery operation');
  }

  const fields = entry.operation === 'INSERT' ? tripFields : tripFields.filter((key) => Object.hasOwn(row, key));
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
  if (entry.operation === 'UPDATE') {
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

async function ensureReplayLedger(conn: PoolConnection) {
  try {
    await conn.query('SELECT 1 FROM Recovery_Applied LIMIT 0');
  } catch (error) {
    if (!(error instanceof Error) || !('code' in error) || error.code !== 'ER_NO_SUCH_TABLE') throw error;
    await conn.query(`CREATE TABLE IF NOT EXISTS Recovery_Applied (
      SourceNodeID TINYINT UNSIGNED NOT NULL,
      LogID INT NOT NULL,
      TxnID VARCHAR(100) NOT NULL,
      PRIMARY KEY (SourceNodeID, LogID, TxnID)
    ) ENGINE=InnoDB`);
  }
}

export async function replayRecovery(sourceNode: NodeId, targetNode: NodeId, logger: FastifyBaseLogger) {
  let source: PoolConnection | null = null;
  let target: PoolConnection | null = null;
  let syncedCount = 0;
  let logId: number | undefined;
  const pending = [toRecoveryNodeName(targetNode), pendingStatus];
  try {
    source = await getNodeConnection(sourceNode);
    while (syncedCount < batchSize) {
      await source.query('SET TRANSACTION ISOLATION LEVEL READ COMMITTED');
      await source.beginTransaction();
      const [[entry]] = await source.execute<PendingEntry[]>(
        `SELECT LogID AS logId, TxnID AS transactionId, OperationType AS operation, DataPayload AS payload
         FROM Recovery_Log WHERE TargetNodeID = ? AND Status = ? ORDER BY LogID LIMIT 1 FOR UPDATE`,
        pending,
      );
      if (!entry) {
        await source.commit();
        return { success: true, syncedCount, hasMore: false };
      }
      logId = entry.logId;

      if (!target) {
        target = await getNodeConnection(targetNode);
        await ensureReplayLedger(target);
      }
      await target.beginTransaction();
      const key = [sourceNode, entry.logId, entry.transactionId];
      const [[applied]] = await target.execute<RowDataPacket[]>(
        'SELECT LogID FROM Recovery_Applied WHERE SourceNodeID = ? AND LogID = ? AND TxnID = ? FOR UPDATE',
        key,
      );
      if (!applied) {
        await applyTripChange(target, entry);
        await target.execute('INSERT INTO Recovery_Applied (SourceNodeID, LogID, TxnID) VALUES (?, ?, ?)', key);
      }
      // Keep the destination write and its replay receipt atomic across source retries.
      await target.commit();
      await source.execute("UPDATE Recovery_Log SET Status = 'SYNCED' WHERE LogID = ?", [entry.logId]);
      await source.commit();
      syncedCount++;
    }
    const [[remaining]] = await source.execute<RowDataPacket[]>(
      'SELECT LogID FROM Recovery_Log WHERE TargetNodeID = ? AND Status = ? LIMIT 1',
      pending,
    );
    return { success: true, syncedCount, hasMore: Boolean(remaining) };
  } catch (err) {
    const context = { sourceNode, targetNode, logId, syncedCount };
    logger.warn({ ...context, err }, 'Recovery replay stopped');
    await safeRollback(target, logger, context);
    await safeRollback(source, logger, context);
    throw err;
  } finally {
    target?.release();
    source?.release();
  }
}
