import { randomUUID } from 'node:crypto';
import type { FastifyBaseLogger } from 'fastify';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { env, type IsolationLevel, type NodeId } from '../config/env.js';
import { getNodeConnection } from '../db/pools.js';
import type { Trip, TxMetadata, UpdateTripBody } from '../schemas/trips.js';
import { replicateDelete, replicateUpdate } from './replication.js';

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

export interface TripRow extends RowDataPacket {
  trip_id: number;
  pickup_date: string;
  pickup_borough: string;
  payment_method: string;
  total_amount: string | number;
  trip_distance: string | number;
}

/**
 * Normalizes a MySQL row (where DECIMAL columns arrive as strings) into the API Trip shape.
 */
export function mapTripRow(row: TripRow): Trip {
  return {
    trip_id: row.trip_id,
    pickup_date: row.pickup_date,
    pickup_borough: row.pickup_borough,
    payment_method: row.payment_method,
    total_amount: Number(row.total_amount),
    trip_distance: Number(row.trip_distance),
  };
}

/**
 * Detects MySQL retryable concurrency errors:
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
 * Safely rolls back an open connection without masking the original error.
 */
export async function safeRollback(
  conn: PoolConnection | null,
  logger: FastifyBaseLogger,
  meta: Record<string, unknown>,
): Promise<void> {
  if (!conn) return;
  try {
    await conn.rollback();
  } catch (rollbackErr) {
    logger.warn({ ...meta, err: rollbackErr }, 'Rollback failed');
  }
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withConcurrencyRetry<T>(
  operationName: 'globalUpdate' | 'globalDelete',
  tripId: number,
  txId: string,
  logger: FastifyBaseLogger,
  fn: (attempt: number) => Promise<T>,
): Promise<T> {
  for (let attempt = 1; attempt <= env.maxTxRetries; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      if (isRetryableMysqlError(err)) {
        logger.warn(
          { txId, tripId, attempt, maxRetries: env.maxTxRetries, err },
          `Retryable concurrency error during ${operationName}`,
        );
        if (attempt < env.maxTxRetries) {
          await sleep(25 * attempt + Math.floor(Math.random() * 25));
          continue;
        }
        throw new ConcurrencyConflictError(
          `${operationName} on trip ${tripId} failed after ${env.maxTxRetries} attempts due to lock contention (txId=${txId}).`,
        );
      }
      throw err;
    }
  }

  throw new ConcurrencyConflictError(
    `${operationName} on trip ${tripId} exhausted retries (txId=${txId}).`,
  );
}

/**
 * Builds a parameterized SQL SET clause from a partial trip patch.
 */
export function buildUpdateClause(patch: Omit<UpdateTripBody, 'isolationLevel'>): {
  setSql: string;
  values: Array<string | number>;
} {
  const fields: string[] = [];
  const values: Array<string | number> = [];

  if (patch.pickup_borough !== undefined) {
    fields.push('pickup_borough = ?');
    values.push(patch.pickup_borough);
  }
  if (patch.payment_method !== undefined) {
    fields.push('payment_method = ?');
    values.push(patch.payment_method);
  }
  if (patch.total_amount !== undefined) {
    fields.push('total_amount = ?');
    values.push(patch.total_amount);
  }
  if (patch.trip_distance !== undefined) {
    fields.push('trip_distance = ?');
    values.push(patch.trip_distance);
  }

  return { setSql: fields.join(', '), values };
}

// ============================================================================
// MAIN CONCURRENCY LOGIC — IMPLEMENT THE THREE FUNCTIONS BELOW
// ============================================================================

export class TripReadUnavailableError extends Error {
  constructor() {
    super('A node was unavailable. The trip could not be located across all nodes.');
  }
}

export async function globalRead(
  options: GlobalReadOptions,
): Promise<{ trip: Trip; meta: TxMetadata }> {
  const txId = randomUUID();
  const start = Date.now();
  const preferredNode = options.sourceNode ?? env.nodeId;
  const isolationLevel = options.isolationLevel ?? env.isolationLevel;
  const targetNodes = [...new Set<NodeId>([preferredNode, 1, 2, 3])];
  const attemptedNodes: NodeId[] = [];
  let unavailable = false;

  for (const targetNode of targetNodes) {
    attemptedNodes.push(targetNode);
    let conn: PoolConnection | null = null;
    try {
      conn = await getNodeConnection(targetNode);
      await conn.query(`SET SESSION TRANSACTION ISOLATION LEVEL ${isolationLevel}`);
      await conn.beginTransaction();
      const [[row]] = await conn.execute<TripRow[]>(
        'SELECT trip_id, pickup_date, pickup_borough, payment_method, total_amount, trip_distance FROM trips WHERE trip_id = ?',
        [options.tripId],
      );
      await conn.commit();
      if (row) {
        return {
          trip: mapTripRow(row),
          meta: { txId, coordinatorNode: env.nodeId, targetNodes: attemptedNodes, isolationLevel, attempts: attemptedNodes.length, durationMs: Date.now() - start },
        };
      }
    } catch (error) {
      unavailable = true;
      options.logger.warn({ err: error, txId, targetNode }, 'Trip read failed on node');
      await safeRollback(conn, options.logger, { txId, targetNode });
    } finally {
      conn?.release();
    }
  }

  if (unavailable) throw new TripReadUnavailableError();
  throw new NotFoundError(`Trip with ID ${options.tripId} not found on any node`);
}

export async function globalUpdate(
  options: GlobalUpdateOptions,
): Promise<{ trip: Trip; meta: TxMetadata }> {
  const txId = randomUUID();
  const isolationLevel = options.isolationLevel ?? env.isolationLevel;

  return withConcurrencyRetry('globalUpdate', options.tripId, txId, options.logger, (attempt) =>
    replicateUpdate({
      tripId: options.tripId,
      patch: options.patch,
      txId,
      attempt,
      isolationLevel,
      logger: options.logger,
    }),
  );
}

export async function globalDelete(
  options: GlobalDeleteOptions,
): Promise<{ deletedTripId: number; meta: TxMetadata }> {
  const txId = randomUUID();
  const isolationLevel = options.isolationLevel ?? env.isolationLevel;

  return withConcurrencyRetry('globalDelete', options.tripId, txId, options.logger, (attempt) =>
    replicateDelete({
      tripId: options.tripId,
      txId,
      attempt,
      isolationLevel,
      logger: options.logger,
    }),
  );
}
