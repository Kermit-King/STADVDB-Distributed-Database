import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import type { NodeId } from '../config/env.js';

export type RecoveryNodeName = 'node1' | 'node2' | 'node3';
export type RecoveryOperation = 'INSERT' | 'UPDATE' | 'DELETE';

export const PENDING_RECOVERY_STATUS = 'COMMITTED_LOCAL_PENDING_RECOVERY';

export interface RecoveryLogEntry {
  txId: string;
  sourceNode: NodeId;
  targetNode: NodeId;
  operation: RecoveryOperation;
  rowData: Record<string, unknown>;
  version?: number;
}

export interface AppliedReceiptEntry {
  sourceNode: number;
  logId: number;
  txId: string;
  tripId: number;
  entryVersion: number;
}

export interface LatestAppliedState {
  latestVersion: number;
  latestAppliedAtMs: number;
}

interface LatestAppliedRow extends RowDataPacket {
  latestVersion: string | number | null;
  latestAppliedAtMs: string | number | null;
}

/**
 * Converts server NodeId (1 | 2 | 3) to Member 3's Recovery_Log node naming ('node1' | 'node2' | 'node3').
 */
export function toRecoveryNodeName(nodeId: NodeId): RecoveryNodeName {
  return `node${nodeId}` as RecoveryNodeName;
}

/**
 * Computes a strictly monotonic version for a trip mutation using a hybrid logical clock
 * (wall-clock milliseconds advanced past any previously observed version).
 */
export function nextEntryVersion(...observedVersions: number[]): number {
  const maxObserved = observedVersions.reduce(
    (max, value) => (Number.isFinite(value) && value > max ? value : max),
    0,
  );
  return Math.max(Date.now(), maxObserved + 1);
}

/**
 * Ensures `Recovery_Applied` exists and contains the versioning columns (`TripID`, `EntryVersion`,
 * `AppliedAt`) needed to detect both duplicate and outdated/superseded recovery entries.
 *
 * Call this outside an active transaction so any schema DDL does not implicitly commit work.
 */
export async function ensureRecoveryAppliedLedger(conn: PoolConnection): Promise<void> {
  try {
    await conn.query('SELECT TripID, EntryVersion, AppliedAt FROM Recovery_Applied LIMIT 0');
    return;
  } catch (error) {
    const code =
      error instanceof Error && 'code' in error ? (error as { code?: unknown }).code : undefined;

    if (code === 'ER_NO_SUCH_TABLE') {
      await conn.query(`CREATE TABLE IF NOT EXISTS Recovery_Applied (
        SourceNodeID TINYINT UNSIGNED NOT NULL,
        LogID INT NOT NULL,
        TxnID VARCHAR(100) NOT NULL,
        TripID INT NULL,
        EntryVersion BIGINT UNSIGNED NOT NULL DEFAULT 0,
        AppliedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        PRIMARY KEY (SourceNodeID, LogID, TxnID),
        INDEX idx_recovery_applied_trip_version (TripID, EntryVersion),
        INDEX idx_recovery_applied_trip_time (TripID, AppliedAt)
      ) ENGINE=InnoDB`);
      return;
    }

    if (code === 'ER_BAD_FIELD_ERROR') {
      const migrations = [
        'ALTER TABLE Recovery_Applied ADD COLUMN TripID INT NULL',
        'ALTER TABLE Recovery_Applied ADD COLUMN EntryVersion BIGINT UNSIGNED NOT NULL DEFAULT 0',
        'ALTER TABLE Recovery_Applied ADD COLUMN AppliedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)',
        'ALTER TABLE Recovery_Applied ADD INDEX idx_recovery_applied_trip_version (TripID, EntryVersion)',
        'ALTER TABLE Recovery_Applied ADD INDEX idx_recovery_applied_trip_time (TripID, AppliedAt)',
      ];
      for (const ddl of migrations) {
        try {
          await conn.query(ddl);
        } catch (alterError) {
          const alterCode =
            alterError instanceof Error && 'code' in alterError
              ? (alterError as { code?: unknown }).code
              : undefined;
          if (alterCode !== 'ER_DUP_FIELDNAME' && alterCode !== 'ER_DUP_KEYNAME') {
            throw alterError;
          }
        }
      }
      return;
    }

    throw error;
  }
}

/**
 * Returns true if `conn` has any pending `Recovery_Log` entry targeting `targetNode` for `tripId`.
 */
export async function hasPendingRecoveryForTrip(
  conn: PoolConnection,
  targetNode: NodeId,
  tripId: number,
): Promise<boolean> {
  const [rows] = await conn.execute<RowDataPacket[]>(
    `SELECT LogID
     FROM Recovery_Log
     WHERE TargetNodeID = ?
       AND Status = ?
       AND CAST(JSON_UNQUOTE(JSON_EXTRACT(DataPayload, '$.trip_id')) AS UNSIGNED) = ?
     LIMIT 1`,
    [toRecoveryNodeName(targetNode), PENDING_RECOVERY_STATUS, tripId],
  );
  return rows.length > 0;
}

/**
 * Reads the latest applied version and timestamp recorded for `tripId` in `Recovery_Applied`.
 */
export async function getLatestAppliedState(
  conn: PoolConnection,
  tripId: number,
  forUpdate = false,
): Promise<LatestAppliedState> {
  const [rows] = await conn.execute<LatestAppliedRow[]>(
    `SELECT MAX(EntryVersion) AS latestVersion,
            MAX(UNIX_TIMESTAMP(AppliedAt) * 1000) AS latestAppliedAtMs
     FROM Recovery_Applied
     WHERE TripID = ?${forUpdate ? ' FOR UPDATE' : ''}`,
    [tripId],
  );
  const row = rows[0];
  return {
    latestVersion: Number(row?.latestVersion ?? 0),
    latestAppliedAtMs: Number(row?.latestAppliedAtMs ?? 0),
  };
}

/**
 * Records an applied write or recovery replay receipt in `Recovery_Applied` within the caller's
 * active transaction.
 */
export async function recordRecoveryApplied(
  conn: PoolConnection,
  entry: AppliedReceiptEntry,
): Promise<void> {
  await conn.execute(
    `INSERT INTO Recovery_Applied (SourceNodeID, LogID, TxnID, TripID, EntryVersion)
     VALUES (?, ?, ?, ?, ?)`,
    [entry.sourceNode, entry.logId, entry.txId, entry.tripId, entry.entryVersion],
  );
}

/**
 * Writes a pending recovery entry to Member 3's `Recovery_Log` table on the given active connection
 * so that the local write and its recovery log entry commit atomically within the same transaction.
 */
export async function insertRecoveryLogOnConnection(
  conn: PoolConnection,
  entry: RecoveryLogEntry,
): Promise<void> {
  const payload =
    entry.version !== undefined ? { ...entry.rowData, _version: entry.version } : entry.rowData;
  const sql = `
    INSERT INTO Recovery_Log (TxnID, TargetNodeID, OperationType, DataPayload, Status)
    VALUES (?, ?, ?, ?, '${PENDING_RECOVERY_STATUS}')
  `;

  await conn.execute(sql, [
    entry.txId,
    toRecoveryNodeName(entry.targetNode),
    entry.operation,
    JSON.stringify(payload),
  ]);
}
