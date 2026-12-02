import { randomUUID } from 'node:crypto';
import type { FastifyBaseLogger } from 'fastify';
import { env, type IsolationLevel, type NodeId } from '../config/env.js';
import { getFragmentNodeForDate, getNodeConnection } from '../db/pools.js';
import type { Trip, TxMetadata, UpdateTripBody } from '../schemas/trips.js';

export class NotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NotFoundError';
  }
}

export class ConcurrencyConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConcurrencyConflictError';
  }
}

export interface GlobalReadOptions {
  tripId: number;
  sourceNode?: NodeId;
  isolationLevel?: IsolationLevel;
  logger: FastifyBaseLogger;
}

export interface GlobalUpdateOptions {
  tripId: number;
  patch: Omit<UpdateTripBody, 'isolationLevel'>;
  isolationLevel?: IsolationLevel;
  logger: FastifyBaseLogger;
}

export interface GlobalDeleteOptions {
  tripId: number;
  isolationLevel?: IsolationLevel;
  logger: FastifyBaseLogger;
}

/**
 * Helper to detect MySQL retryable concurrency errors:
 * - 1213 (ER_LOCK_DEADLOCK)
 * - 1205 (ER_LOCK_WAIT_TIMEOUT)
 */
export function isRetryableMysqlError(err: unknown): boolean {
  if (typeof err !== 'object' || err === null || !('errno' in err)) {
    return false;
  }
  const errno = (err as { errno?: unknown }).errno;
  return errno === 1213 || errno === 1205;
}

/**
 * TODO (Role 1 — Your Core Implementation):
 * Implement MVCC snapshot read on the target node (defaults to env.nodeId).
 * Steps:
 * 1. Acquire a connection with `getNodeConnection(targetNode)`.
 * 2. Set session `SET SESSION TRANSACTION ISOLATION LEVEL ${isolationLevel}`.
 * 3. Run `BEGIN`, `SELECT ... FROM trips WHERE trip_id = ?`, then `COMMIT`.
 * 4. Normalize DECIMAL fields (`Number(row.total_amount)`, `Number(row.trip_distance)`).
 * 5. Always `conn.release()` in `finally`.
 */
export async function globalRead(
  options: GlobalReadOptions,
): Promise<{ trip: Trip; meta: TxMetadata }> {
  const txId = randomUUID();
  const start = Date.now();
  const targetNode = options.sourceNode ?? env.nodeId;
  const isolationLevel = options.isolationLevel ?? env.isolationLevel;

  options.logger.info({ txId, tripId: options.tripId, targetNode, isolationLevel }, 'globalRead invoked');

  // Keep references used until you replace this stub with your SQL transaction logic
  void getNodeConnection;
  void getFragmentNodeForDate;

  throw new Error(
    `globalRead not implemented yet (txId=${txId}, elapsed=${Date.now() - start}ms)`,
  );
}

/**
 * TODO (Role 1 — Your Core Implementation):
 * Implement Centralized Strict 2PL update with Node 1-first lock ordering and retries.
 * Steps:
 * 1. Retry loop up to `env.maxTxRetries` when `isRetryableMysqlError(err)` is true.
 * 2. Get connection for Node 1 (`conn1 = await getNodeConnection(1)`).
 * 3. Configure `innodb_lock_wait_timeout = ${env.lockWaitTimeoutSec}` and isolation level, then `BEGIN`.
 * 4. Lock Node 1 row FIRST: `SELECT * FROM trips WHERE trip_id = ? FOR UPDATE`.
 *    - If missing, rollback & throw `NotFoundError`.
 * 5. Determine fragment node via `getFragmentNodeForDate(row.pickup_date)` (2 or 3) and get `connFrag`.
 * 6. Configure timeout + isolation level on `connFrag`, `BEGIN`, then lock fragment row: `SELECT * FROM trips WHERE trip_id = ? FOR UPDATE`.
 * 7. Execute `UPDATE trips SET ... WHERE trip_id = ?` on BOTH `conn1` and `connFrag`.
 * 8. `COMMIT` both, log with `options.logger`, and release both connections in `finally`.
 * 9. On error, `ROLLBACK` both connections safely before retrying or rethrowing.
 */
export async function globalUpdate(
  options: GlobalUpdateOptions,
): Promise<{ trip: Trip; meta: TxMetadata }> {
  const txId = randomUUID();
  const start = Date.now();
  const isolationLevel = options.isolationLevel ?? env.isolationLevel;

  options.logger.info({ txId, tripId: options.tripId, patch: options.patch, isolationLevel }, 'globalUpdate invoked');

  throw new Error(
    `globalUpdate not implemented yet (txId=${txId}, elapsed=${Date.now() - start}ms)`,
  );
}

/**
 * TODO (Role 1 — Your Core Implementation):
 * Implement Centralized Strict 2PL delete with Node 1-first lock ordering and retries.
 */
export async function globalDelete(
  options: GlobalDeleteOptions,
): Promise<{ deletedTripId: number; meta: TxMetadata }> {
  const txId = randomUUID();
  const start = Date.now();
  const isolationLevel = options.isolationLevel ?? env.isolationLevel;

  options.logger.info({ txId, tripId: options.tripId, isolationLevel }, 'globalDelete invoked');

  throw new Error(
    `globalDelete not implemented yet (txId=${txId}, elapsed=${Date.now() - start}ms)`,
  );
}
