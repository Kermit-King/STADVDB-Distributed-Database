import type { PoolConnection } from 'mysql2/promise';
import type { NodeId } from '../config/env.js';

export type RecoveryNodeName = 'node1' | 'node2' | 'node3';
export type RecoveryOperation = 'INSERT' | 'UPDATE' | 'DELETE';

export interface RecoveryLogEntry {
  txId: string;
  sourceNode: NodeId;
  targetNode: NodeId;
  operation: RecoveryOperation;
  rowData: Record<string, unknown>;
}

/**
 * Converts server NodeId (1 | 2 | 3) to Member 3's Recovery_Log node naming ('node1' | 'node2' | 'node3').
 */
export function toRecoveryNodeName(nodeId: NodeId): RecoveryNodeName {
  return `node${nodeId}` as RecoveryNodeName;
}

/**
 * Writes a pending recovery entry to Member 3's `Recovery_Log` table on the given active connection
 * so that the local write and its recovery log entry commit atomically within the same transaction.
 */
export async function insertRecoveryLogOnConnection(
  conn: PoolConnection,
  entry: RecoveryLogEntry,
): Promise<void> {
  const sql = `
    INSERT INTO Recovery_Log (TxnID, TargetNodeID, OperationType, DataPayload, Status)
    VALUES (?, ?, ?, ?, 'COMMITTED_LOCAL_PENDING_RECOVERY')
  `;

  await conn.execute(sql, [
    entry.txId,
    toRecoveryNodeName(entry.targetNode),
    entry.operation,
    JSON.stringify(entry.rowData),
  ]);
}
