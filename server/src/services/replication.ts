import { randomUUID } from 'node:crypto';
import type { FastifyBaseLogger } from 'fastify';
import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { env, type FragmentNodeId, type IsolationLevel, type NodeId } from '../config/env.js';
import { getFragmentNodeForDate, getNodeConnection } from '../db/pools.js';
import type { Trip, TxMetadata } from '../schemas/trips.js';
import { NotFoundError } from './concurrency.js';
import {
  insertRecoveryLogOnConnection,
  type RecoveryLogEntry,
} from './recoveryBridge.js';

export class ReplicationUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ReplicationUnavailableError';
  }
}

export interface CreateTripInput {
  trip_id?: number;
  pickup_date: string;
  pickup_borough: string;
  payment_method: string;
  total_amount: number;
  trip_distance: number;
}

export interface UpdateTripPatch {
  pickup_date?: string;
  pickup_borough?: string;
  payment_method?: string;
  total_amount?: number;
  trip_distance?: number;
}

export interface ReplicationDeps {
  getConnection: (nodeId: NodeId) => Promise<PoolConnection>;
  logPendingRecovery: (conn: PoolConnection, entry: RecoveryLogEntry) => Promise<void>;
}

const defaultDeps: ReplicationDeps = {
  getConnection: getNodeConnection,
  logPendingRecovery: insertRecoveryLogOnConnection,
};

export interface ReplicateInsertOptions {
  trip: CreateTripInput;
  txId?: string;
  attempt?: number;
  isolationLevel?: IsolationLevel;
  logger: FastifyBaseLogger;
  deps?: Partial<ReplicationDeps>;
}

export interface ReplicateUpdateOptions {
  tripId: number;
  patch: UpdateTripPatch;
  txId?: string;
  attempt?: number;
  isolationLevel?: IsolationLevel;
  logger: FastifyBaseLogger;
  deps?: Partial<ReplicationDeps>;
}

export interface ReplicateDeleteOptions {
  tripId: number;
  txId?: string;
  attempt?: number;
  isolationLevel?: IsolationLevel;
  logger: FastifyBaseLogger;
  deps?: Partial<ReplicationDeps>;
}

interface TripRow extends RowDataPacket {
  trip_id: number;
  pickup_date: string | Date;
  pickup_borough: string;
  payment_method: string;
  total_amount: string | number;
  trip_distance: string | number;
}

const NODE_UNAVAILABLE_CODES = new Set([
  'ECONNREFUSED',
  'ETIMEDOUT',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'ECONNRESET',
  'EPIPE',
  'PROTOCOL_CONNECTION_LOST',
  'PROTOCOL_ENQUEUE_AFTER_FATAL_ERROR',
  'ER_SERVER_SHUTDOWN',
  'CR_CONN_HOST_ERROR',
  'CR_SERVER_GONE_ERROR',
  'CR_SERVER_LOST',
]);

const NODE_UNAVAILABLE_ERRNOS = new Set([2002, 2003, 2006, 2013]);

/**
 * Returns true if the error indicates a node/network outage rather than a SQL or lock error.
 */
export function isNodeUnavailableError(err: unknown): boolean {
  if (typeof err !== 'object' || err === null) return false;
  const code = 'code' in err ? (err as { code?: unknown }).code : undefined;
  const errno = 'errno' in err ? (err as { errno?: unknown }).errno : undefined;
  if (typeof code === 'string' && NODE_UNAVAILABLE_CODES.has(code)) return true;
  if (typeof errno === 'number' && NODE_UNAVAILABLE_ERRNOS.has(errno)) return true;
  return false;
}

/**
 * Returns the ordered replication pair [1, fragmentNode] for a given pickup_date.
 * Always orders Node 1 first to align with Member 1's deadlock-free lock ordering.
 */
export function getTargetNodesForDate(pickupDate: string): [1, FragmentNodeId] {
  return [1, getFragmentNodeForDate(pickupDate)];
}

export function normalizeTripRow(row: TripRow): Trip {
  const pickupDate =
    row.pickup_date instanceof Date
      ? row.pickup_date.toISOString().slice(0, 10)
      : String(row.pickup_date).slice(0, 10);

  return {
    trip_id: Number(row.trip_id),
    pickup_date: pickupDate,
    pickup_borough: row.pickup_borough,
    payment_method: row.payment_method,
    total_amount: Number(row.total_amount),
    trip_distance: Number(row.trip_distance),
  };
}

async function configureSessionAndBegin(
  conn: PoolConnection,
  isolationLevel: IsolationLevel,
): Promise<void> {
  await conn.query(`SET SESSION innodb_lock_wait_timeout = ${env.lockWaitTimeoutSec}`);
  await conn.query(`SET SESSION TRANSACTION ISOLATION LEVEL ${isolationLevel}`);
  await conn.beginTransaction();
}

async function safeRollback(conn: PoolConnection | null): Promise<void> {
  if (!conn) return;
  try {
    await conn.rollback();
  } catch {
    // Ignore rollback errors on dropped connections.
  }
}

function safeRelease(conn: PoolConnection | null): void {
  if (!conn) return;
  try {
    conn.release();
  } catch {
    // Ignore release errors.
  }
}

async function tryAcquireNode(
  nodeId: NodeId,
  deps: ReplicationDeps,
): Promise<{ conn: PoolConnection | null; error: unknown }> {
  try {
    const conn = await deps.getConnection(nodeId);
    return { conn, error: null };
  } catch (err) {
    if (isNodeUnavailableError(err)) {
      return { conn: null, error: err };
    }
    throw err;
  }
}

async function insertTripOnConn(
  conn: PoolConnection,
  trip: CreateTripInput,
): Promise<number> {
  if (trip.trip_id !== undefined) {
    await conn.execute<ResultSetHeader>(
      `INSERT INTO trips (trip_id, pickup_date, pickup_borough, payment_method, total_amount, trip_distance)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        trip.trip_id,
        trip.pickup_date,
        trip.pickup_borough,
        trip.payment_method,
        trip.total_amount,
        trip.trip_distance,
      ],
    );
    return trip.trip_id;
  }

  const [result] = await conn.execute<ResultSetHeader>(
    `INSERT INTO trips (pickup_date, pickup_borough, payment_method, total_amount, trip_distance)
     VALUES (?, ?, ?, ?, ?)`,
    [
      trip.pickup_date,
      trip.pickup_borough,
      trip.payment_method,
      trip.total_amount,
      trip.trip_distance,
    ],
  );
  return Number(result.insertId);
}

function buildUpdateSql(
  tripId: number,
  patch: UpdateTripPatch,
): { sql: string; values: Array<string | number> } {
  const entries = Object.entries(patch).filter(
    (entry): entry is [string, string | number] => entry[1] !== undefined,
  );
  const setClause = entries.map(([key]) => `${key} = ?`).join(', ');
  const values: Array<string | number> = entries.map(([, value]) => value);
  values.push(tripId);
  return {
    sql: `UPDATE trips SET ${setClause} WHERE trip_id = ?`,
    values,
  };
}

function buildMeta(params: {
  txId: string;
  targetNodes: NodeId[];
  replicatedNodes: NodeId[];
  pendingRecoveryNodes: NodeId[];
  isolationLevel: IsolationLevel;
  attempts: number;
  startMs: number;
}): TxMetadata {
  return {
    txId: params.txId,
    coordinatorNode: env.nodeId,
    targetNodes: params.targetNodes,
    replicatedNodes: params.replicatedNodes,
    pendingRecoveryNodes: params.pendingRecoveryNodes,
    isolationLevel: params.isolationLevel,
    attempts: params.attempts,
    durationMs: Date.now() - params.startMs,
  };
}

/**
 * Synchronous Multi-Master INSERT with Asynchronous Fallback on Failure.
 *
 * - Both Node 1 and the target fragment node up: inserts on Node 1 first to obtain a
 *   canonical `trip_id`, replicates the exact row to the fragment node, and commits both.
 * - One node unreachable: commits on the surviving node and atomically records an INSERT
 *   entry in `Recovery_Log` targeting the unreachable node for Member 3's sync engine.
 * - Both nodes unreachable: throws `ReplicationUnavailableError`.
 */
export async function replicateInsert(
  options: ReplicateInsertOptions,
): Promise<{ trip: Trip; meta: TxMetadata }> {
  const txId = options.txId ?? randomUUID();
  const attempts = options.attempt ?? 1;
  const startMs = Date.now();
  const isolationLevel = options.isolationLevel ?? env.isolationLevel;
  const deps: ReplicationDeps = { ...defaultDeps, ...options.deps };
  const [centralNode, fragmentNode] = getTargetNodesForDate(options.trip.pickup_date);

  const [centralAttempt, fragAttempt] = await Promise.all([
    tryAcquireNode(centralNode, deps),
    tryAcquireNode(fragmentNode, deps),
  ]);

  let connCentral = centralAttempt.conn;
  let connFrag = fragAttempt.conn;

  if (!connCentral && !connFrag) {
    throw new ReplicationUnavailableError(
      `Both Node ${centralNode} and Node ${fragmentNode} are unreachable for INSERT (txId=${txId}).`,
    );
  }

  // Case 1: Both nodes reachable -> synchronous dual-write
  if (connCentral && connFrag) {
    let centralCommitted = false;
    let createdTrip: Trip | null = null;

    try {
      await configureSessionAndBegin(connCentral, isolationLevel);
      await configureSessionAndBegin(connFrag, isolationLevel);

      const tripId = await insertTripOnConn(connCentral, options.trip);
      createdTrip = {
        trip_id: tripId,
        pickup_date: options.trip.pickup_date,
        pickup_borough: options.trip.pickup_borough,
        payment_method: options.trip.payment_method,
        total_amount: options.trip.total_amount,
        trip_distance: options.trip.trip_distance,
      };

      await insertTripOnConn(connFrag, createdTrip);

      await connCentral.commit();
      centralCommitted = true;

      try {
        await connFrag.commit();
      } catch (fragCommitErr) {
        if (isNodeUnavailableError(fragCommitErr)) {
          options.logger.warn(
            { txId, tripId, fragmentNode, err: fragCommitErr },
            'Fragment node dropped during COMMIT; logging to Recovery_Log on Node 1',
          );
          await deps.logPendingRecovery(connCentral, {
            txId,
            sourceNode: centralNode,
            targetNode: fragmentNode,
            operation: 'INSERT',
            rowData: { ...createdTrip },
          });
          return {
            trip: createdTrip,
            meta: buildMeta({
              txId,
              targetNodes: [centralNode, fragmentNode],
              replicatedNodes: [centralNode],
              pendingRecoveryNodes: [fragmentNode],
              isolationLevel,
              attempts,
              startMs,
            }),
          };
        }
        throw fragCommitErr;
      }

      options.logger.info(
        { txId, tripId, nodes: [centralNode, fragmentNode] },
        'Synchronously replicated INSERT across Node 1 and fragment node',
      );

      return {
        trip: createdTrip,
        meta: buildMeta({
          txId,
          targetNodes: [centralNode, fragmentNode],
          replicatedNodes: [centralNode, fragmentNode],
          pendingRecoveryNodes: [],
          isolationLevel,
          attempts,
          startMs,
        }),
      };
    } catch (err) {
      if (!centralCommitted) {
        await safeRollback(connCentral);
      }
      await safeRollback(connFrag);

      // If fragment node died mid-transaction before commit, fall back to Node 1 + Recovery_Log
      if (!centralCommitted && createdTrip && isNodeUnavailableError(err)) {
        options.logger.warn(
          { txId, fragmentNode, err },
          'Fragment node failed mid-INSERT; falling back to Node 1 + Recovery_Log',
        );
        await configureSessionAndBegin(connCentral, isolationLevel);
        const fallbackTripId = await insertTripOnConn(connCentral, options.trip);
        const fallbackTrip: Trip = { ...createdTrip, trip_id: fallbackTripId };
        await deps.logPendingRecovery(connCentral, {
          txId,
          sourceNode: centralNode,
          targetNode: fragmentNode,
          operation: 'INSERT',
          rowData: { ...fallbackTrip },
        });
        await connCentral.commit();
        return {
          trip: fallbackTrip,
          meta: buildMeta({
            txId,
            targetNodes: [centralNode, fragmentNode],
            replicatedNodes: [centralNode],
            pendingRecoveryNodes: [fragmentNode],
            isolationLevel,
            attempts,
            startMs,
          }),
        };
      }

      throw err;
    } finally {
      safeRelease(connCentral);
      safeRelease(connFrag);
    }
  }

  // Case 2: Exactly one node reachable -> commit locally + write Recovery_Log atomically
  const survivingNode: NodeId = connCentral ? centralNode : fragmentNode;
  const failedNode: NodeId = connCentral ? fragmentNode : centralNode;
  const survivingConn = (connCentral ?? connFrag)!;

  try {
    await configureSessionAndBegin(survivingConn, isolationLevel);
    const tripId = await insertTripOnConn(survivingConn, options.trip);
    const createdTrip: Trip = {
      trip_id: tripId,
      pickup_date: options.trip.pickup_date,
      pickup_borough: options.trip.pickup_borough,
      payment_method: options.trip.payment_method,
      total_amount: options.trip.total_amount,
      trip_distance: options.trip.trip_distance,
    };

    await deps.logPendingRecovery(survivingConn, {
      txId,
      sourceNode: survivingNode,
      targetNode: failedNode,
      operation: 'INSERT',
      rowData: { ...createdTrip },
    });

    await survivingConn.commit();

    options.logger.warn(
      { txId, tripId, survivingNode, failedNode },
      'INSERT committed locally with pending Recovery_Log entry due to node outage',
    );

    return {
      trip: createdTrip,
      meta: buildMeta({
        txId,
        targetNodes: [centralNode, fragmentNode],
        replicatedNodes: [survivingNode],
        pendingRecoveryNodes: [failedNode],
        isolationLevel,
        attempts,
        startMs,
      }),
    };
  } catch (err) {
    await safeRollback(survivingConn);
    throw err;
  } finally {
    safeRelease(survivingConn);
  }
}

/**
 * Synchronous Multi-Master UPDATE with Node 1-first lock ordering, cross-fragment
 * migration when `pickup_date` crosses the 2026-06-15 / 2026-06-16 boundary,
 * and Asynchronous Fallback to `Recovery_Log` on node outage.
 */
export async function replicateUpdate(
  options: ReplicateUpdateOptions,
): Promise<{ trip: Trip; meta: TxMetadata }> {
  const txId = options.txId ?? randomUUID();
  const attempts = options.attempt ?? 1;
  const startMs = Date.now();
  const isolationLevel = options.isolationLevel ?? env.isolationLevel;
  const deps: ReplicationDeps = { ...defaultDeps, ...options.deps };

  const centralAttempt = await tryAcquireNode(1, deps);
  const connCentral = centralAttempt.conn;

  // Normal path (Node 1 reachable): lock Node 1 first to guarantee deadlock-free ordering.
  if (connCentral) {
    let connOldFrag: PoolConnection | null = null;
    let connNewFrag: PoolConnection | null = null;

    try {
      await configureSessionAndBegin(connCentral, isolationLevel);

      const [rows] = await connCentral.execute<TripRow[]>(
        'SELECT * FROM trips WHERE trip_id = ? FOR UPDATE',
        [options.tripId],
      );
      const existingRow = rows[0];
      if (!existingRow) {
        await safeRollback(connCentral);
        throw new NotFoundError(`Trip ${options.tripId} not found.`);
      }

      const currentTrip = normalizeTripRow(existingRow);
      const oldFragNode = getFragmentNodeForDate(currentTrip.pickup_date);
      const updatedTrip: Trip = {
        ...currentTrip,
        ...options.patch,
      };
      const newFragNode = getFragmentNodeForDate(updatedTrip.pickup_date);
      const isCrossFragment = oldFragNode !== newFragNode;

      const { sql: updateSql, values: updateValues } = buildUpdateSql(
        options.tripId,
        options.patch,
      );

      // Apply update on Node 1
      await connCentral.execute(updateSql, updateValues);

      const pendingRecoveryNodes: NodeId[] = [];
      const replicatedNodes: NodeId[] = [1];
      const targetNodes: NodeId[] = isCrossFragment
        ? [1, oldFragNode, newFragNode]
        : [1, oldFragNode];

      if (!isCrossFragment) {
        const fragAttempt = await tryAcquireNode(oldFragNode, deps);
        connOldFrag = fragAttempt.conn;

        if (connOldFrag) {
          await configureSessionAndBegin(connOldFrag, isolationLevel);
          await connOldFrag.execute<TripRow[]>(
            'SELECT * FROM trips WHERE trip_id = ? FOR UPDATE',
            [options.tripId],
          );
          await connOldFrag.execute(updateSql, updateValues);
          await connCentral.commit();
          await connOldFrag.commit();
          replicatedNodes.push(oldFragNode);
        } else {
          await deps.logPendingRecovery(connCentral, {
            txId,
            sourceNode: 1,
            targetNode: oldFragNode,
            operation: 'UPDATE',
            rowData: { trip_id: options.tripId, ...options.patch },
          });
          await connCentral.commit();
          pendingRecoveryNodes.push(oldFragNode);
        }
      } else {
        // Cross-fragment migration: DELETE from oldFragNode, INSERT into newFragNode
        const [oldAttempt, newAttempt] = await Promise.all([
          tryAcquireNode(oldFragNode, deps),
          tryAcquireNode(newFragNode, deps),
        ]);
        connOldFrag = oldAttempt.conn;
        connNewFrag = newAttempt.conn;

        if (connOldFrag) {
          await configureSessionAndBegin(connOldFrag, isolationLevel);
          await connOldFrag.execute('DELETE FROM trips WHERE trip_id = ?', [options.tripId]);
        } else {
          await deps.logPendingRecovery(connCentral, {
            txId,
            sourceNode: 1,
            targetNode: oldFragNode,
            operation: 'DELETE',
            rowData: { trip_id: options.tripId },
          });
          pendingRecoveryNodes.push(oldFragNode);
        }

        if (connNewFrag) {
          await configureSessionAndBegin(connNewFrag, isolationLevel);
          await insertTripOnConn(connNewFrag, updatedTrip);
        } else {
          await deps.logPendingRecovery(connCentral, {
            txId,
            sourceNode: 1,
            targetNode: newFragNode,
            operation: 'INSERT',
            rowData: { ...updatedTrip },
          });
          pendingRecoveryNodes.push(newFragNode);
        }

        await connCentral.commit();
        if (connOldFrag) {
          await connOldFrag.commit();
          replicatedNodes.push(oldFragNode);
        }
        if (connNewFrag) {
          await connNewFrag.commit();
          replicatedNodes.push(newFragNode);
        }
      }

      options.logger.info(
        { txId, tripId: options.tripId, replicatedNodes, pendingRecoveryNodes, isCrossFragment },
        'Completed replicated UPDATE',
      );

      return {
        trip: updatedTrip,
        meta: buildMeta({
          txId,
          targetNodes,
          replicatedNodes,
          pendingRecoveryNodes,
          isolationLevel,
          attempts,
          startMs,
        }),
      };
    } catch (err) {
      await safeRollback(connCentral);
      await safeRollback(connOldFrag);
      await safeRollback(connNewFrag);
      throw err;
    } finally {
      safeRelease(connCentral);
      safeRelease(connOldFrag);
      safeRelease(connNewFrag);
    }
  }

  // Fallback path (Node 1 is down): locate trip on Fragment Node 2 or 3, update locally, and log for Node 1.
  let reachableFragments = 0;
  for (const fragNode of [2, 3] as const) {
    const attempt = await tryAcquireNode(fragNode, deps);
    if (!attempt.conn) continue;
    reachableFragments++;
    const connFrag = attempt.conn;

    try {
      await configureSessionAndBegin(connFrag, isolationLevel);
      const [rows] = await connFrag.execute<TripRow[]>(
        'SELECT * FROM trips WHERE trip_id = ? FOR UPDATE',
        [options.tripId],
      );
      const existingRow = rows[0];
      if (!existingRow) {
        await safeRollback(connFrag);
        continue;
      }

      const currentTrip = normalizeTripRow(existingRow);
      const updatedTrip: Trip = { ...currentTrip, ...options.patch };
      const newFragNode = getFragmentNodeForDate(updatedTrip.pickup_date);
      if (newFragNode !== fragNode) {
        await safeRollback(connFrag);
        throw new ReplicationUnavailableError(
          `Cannot migrate trip ${options.tripId} across fragments while Node 1 is offline.`,
        );
      }

      const { sql: updateSql, values: updateValues } = buildUpdateSql(
        options.tripId,
        options.patch,
      );
      await connFrag.execute(updateSql, updateValues);
      await deps.logPendingRecovery(connFrag, {
        txId,
        sourceNode: fragNode,
        targetNode: 1,
        operation: 'UPDATE',
        rowData: { trip_id: options.tripId, ...options.patch },
      });
      await connFrag.commit();

      options.logger.warn(
        { txId, tripId: options.tripId, survivingNode: fragNode },
        'UPDATE committed locally on fragment node with pending Recovery_Log for Node 1',
      );

      return {
        trip: updatedTrip,
        meta: buildMeta({
          txId,
          targetNodes: [1, fragNode],
          replicatedNodes: [fragNode],
          pendingRecoveryNodes: [1],
          isolationLevel,
          attempts,
          startMs,
        }),
      };
    } catch (err) {
      await safeRollback(connFrag);
      throw err;
    } finally {
      safeRelease(connFrag);
    }
  }

  if (reachableFragments === 0) {
    throw new ReplicationUnavailableError(
      `All database nodes are unreachable for UPDATE on trip ${options.tripId} (txId=${txId}).`,
    );
  }
  throw new NotFoundError(`Trip ${options.tripId} not found.`);
}

/**
 * Synchronous Multi-Master DELETE with Node 1-first lock ordering and Asynchronous Fallback
 * to `Recovery_Log` on node outage.
 */
export async function replicateDelete(
  options: ReplicateDeleteOptions,
): Promise<{ deletedTripId: number; meta: TxMetadata }> {
  const txId = options.txId ?? randomUUID();
  const attempts = options.attempt ?? 1;
  const startMs = Date.now();
  const isolationLevel = options.isolationLevel ?? env.isolationLevel;
  const deps: ReplicationDeps = { ...defaultDeps, ...options.deps };

  const centralAttempt = await tryAcquireNode(1, deps);
  const connCentral = centralAttempt.conn;

  if (connCentral) {
    let connFrag: PoolConnection | null = null;

    try {
      await configureSessionAndBegin(connCentral, isolationLevel);

      const [rows] = await connCentral.execute<TripRow[]>(
        'SELECT * FROM trips WHERE trip_id = ? FOR UPDATE',
        [options.tripId],
      );
      const existingRow = rows[0];
      if (!existingRow) {
        await safeRollback(connCentral);
        throw new NotFoundError(`Trip ${options.tripId} not found.`);
      }

      const currentTrip = normalizeTripRow(existingRow);
      const fragNode = getFragmentNodeForDate(currentTrip.pickup_date);

      await connCentral.execute('DELETE FROM trips WHERE trip_id = ?', [options.tripId]);

      const fragAttempt = await tryAcquireNode(fragNode, deps);
      connFrag = fragAttempt.conn;

      const replicatedNodes: NodeId[] = [1];
      const pendingRecoveryNodes: NodeId[] = [];

      if (connFrag) {
        await configureSessionAndBegin(connFrag, isolationLevel);
        await connFrag.execute<TripRow[]>(
          'SELECT * FROM trips WHERE trip_id = ? FOR UPDATE',
          [options.tripId],
        );
        await connFrag.execute('DELETE FROM trips WHERE trip_id = ?', [options.tripId]);
        await connCentral.commit();
        await connFrag.commit();
        replicatedNodes.push(fragNode);
      } else {
        await deps.logPendingRecovery(connCentral, {
          txId,
          sourceNode: 1,
          targetNode: fragNode,
          operation: 'DELETE',
          rowData: { trip_id: options.tripId },
        });
        await connCentral.commit();
        pendingRecoveryNodes.push(fragNode);
      }

      options.logger.info(
        { txId, tripId: options.tripId, replicatedNodes, pendingRecoveryNodes },
        'Completed replicated DELETE',
      );

      return {
        deletedTripId: options.tripId,
        meta: buildMeta({
          txId,
          targetNodes: [1, fragNode],
          replicatedNodes,
          pendingRecoveryNodes,
          isolationLevel,
          attempts,
          startMs,
        }),
      };
    } catch (err) {
      await safeRollback(connCentral);
      await safeRollback(connFrag);
      throw err;
    } finally {
      safeRelease(connCentral);
      safeRelease(connFrag);
    }
  }

  // Fallback path (Node 1 is down): find row on Fragment Node 2 or 3, delete locally, and log for Node 1.
  let reachableFragments = 0;
  for (const fragNode of [2, 3] as const) {
    const attempt = await tryAcquireNode(fragNode, deps);
    if (!attempt.conn) continue;
    reachableFragments++;
    const connFrag = attempt.conn;

    try {
      await configureSessionAndBegin(connFrag, isolationLevel);
      const [rows] = await connFrag.execute<TripRow[]>(
        'SELECT * FROM trips WHERE trip_id = ? FOR UPDATE',
        [options.tripId],
      );
      if (!rows[0]) {
        await safeRollback(connFrag);
        continue;
      }

      await connFrag.execute('DELETE FROM trips WHERE trip_id = ?', [options.tripId]);
      await deps.logPendingRecovery(connFrag, {
        txId,
        sourceNode: fragNode,
        targetNode: 1,
        operation: 'DELETE',
        rowData: { trip_id: options.tripId },
      });
      await connFrag.commit();

      options.logger.warn(
        { txId, tripId: options.tripId, survivingNode: fragNode },
        'DELETE committed locally on fragment node with pending Recovery_Log for Node 1',
      );

      return {
        deletedTripId: options.tripId,
        meta: buildMeta({
          txId,
          targetNodes: [1, fragNode],
          replicatedNodes: [fragNode],
          pendingRecoveryNodes: [1],
          isolationLevel,
          attempts,
          startMs,
        }),
      };
    } catch (err) {
      await safeRollback(connFrag);
      throw err;
    } finally {
      safeRelease(connFrag);
    }
  }

  if (reachableFragments === 0) {
    throw new ReplicationUnavailableError(
      `All database nodes are unreachable for DELETE on trip ${options.tripId} (txId=${txId}).`,
    );
  }
  throw new NotFoundError(`Trip ${options.tripId} not found.`);
}
