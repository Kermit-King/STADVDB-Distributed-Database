import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from '@sinclair/typebox';
import type { RowDataPacket } from 'mysql2';
import { env, type NodeId } from '../config/env.js';
import { requireTestLabAuth } from '../config/testLabAuth.js';
import { getFragmentNodeForDate, pools } from '../db/pools.js';
import { mapTripRow, type TripRow } from '../services/concurrency.js';
import { replayRecovery } from '../services/recovery.js';

const pagination = {
  limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 100, default: 25 })),
  offset: Type.Optional(Type.Integer({ minimum: 0, maximum: 1_000_000, default: 0 })),
};
const nodeIds = [1, 2, 3] as const;

interface RecoveryLogRow extends RowDataPacket {
  logId: number;
  transactionId: string;
  targetNode: string;
  operation: string;
  status: string | null;
  timestamp: string | null;
  timestampEpoch: string | number | null;
}

export const reportingRoutes: FastifyPluginAsyncTypebox = async (app) => {
  app.get('/trips', {
    schema: { querystring: Type.Object({
      ...pagination,
      tripId: Type.Optional(Type.Integer({ minimum: 1 })),
      borough: Type.Optional(Type.String({ minLength: 1, maxLength: 50 })),
      paymentMethod: Type.Optional(Type.String({ minLength: 1, maxLength: 30 })),
      pickupDate: Type.Optional(Type.String({ format: 'date' })),
    }) },
  }, async (request, reply) => {
    const { limit = 25, offset = 0, tripId, borough, paymentMethod, pickupDate } = request.query;
    const filters = [
      ['trip_id', tripId], ['pickup_borough', borough],
      ['payment_method', paymentMethod], ['pickup_date', pickupDate],
    ] as const;
    const active = filters.filter(([, value]) => value !== undefined);
    const conditions = active.map(([column]) => `${column} = ?`);
    const values = active.map(([, value]) => value!);

    async function readRows(nodeId: NodeId, size: number, skip: number, after?: number) {
      const predicates = after === undefined ? conditions : [...conditions, 'trip_id > ?'];
      const where = predicates.length ? `WHERE ${predicates.join(' AND ')}` : '';
      const [rows] = await pools[nodeId].execute<TripRow[]>(
        `SELECT trip_id, pickup_date, pickup_borough, payment_method, total_amount, trip_distance
         FROM trips ${where} ORDER BY trip_id LIMIT ? OFFSET ?`,
        [...values, ...(after === undefined ? [] : [after]), size, skip],
      );
      return rows;
    }

    function page(rows: TripRow[]) {
      return { trips: rows.slice(0, limit).map(mapTripRow), limit, offset, hasMore: rows.length > limit };
    }

    try {
      return page(await readRows(1, limit + 1, offset));
    } catch (error) {
      request.log.warn({ err: error }, 'Could not list trips from Node 1. Trying partitions.');
    }

    try {
      if (pickupDate) return page(await readRows(getFragmentNodeForDate(pickupDate), limit + 1, offset));
      if (tripId !== undefined) {
        if (offset > 0) return page([]);
        const fragments = await Promise.allSettled([readRows(2, 1, 0), readRows(3, 1, 0)]);
        for (const result of fragments) {
          if (result.status === 'fulfilled' && result.value.length) return page(result.value);
        }
        for (const result of fragments) {
          if (result.status === 'rejected') throw result.reason;
        }
        return page([]);
      }

      // Merge bounded batches so a large offset does not load both fragments into memory.
      const batchSize = 250;
      const rows: TripRow[] = [];
      let skipped = 0;
      let after: number | undefined;
      while (rows.length <= limit) {
        const [early, late] = await Promise.all([readRows(2, batchSize, 0, after), readRows(3, batchSize, 0, after)]);
        const sorted = [...early, ...late].sort((a, b) => a.trip_id - b.trip_id);
        let consumed = 0;
        for (const row of sorted) {
          if (row.trip_id === after) continue;
          after = row.trip_id;
          consumed++;
          if (skipped < offset) skipped++;
          else rows.push(row);
          if (consumed === batchSize || rows.length > limit) break;
        }
        if (consumed < batchSize) break;
      }
      return page(rows);
    } catch (error) {
      request.log.error({ err: error }, 'Could not list trips from the partitions');
      return reply.code(503).send({ error: 'TRIP_LIST_UNAVAILABLE', message: 'The trip list is currently unavailable.' });
    }
  });

  app.get('/nodes/summary', async (request) => {
    const nodes = await Promise.all(nodeIds.map(async (nodeId) => {
      try {
        const [[row]] = await pools[nodeId].execute<(RowDataPacket & { recordCount: number })[]>(
          'SELECT COUNT(*) AS recordCount FROM trips',
        );
        if (!row) throw new Error('Trip count query returned no result');
        return { nodeId, recordCount: Number(row.recordCount), checkedAt: new Date().toISOString() };
      } catch (error) {
        request.log.warn({ err: error, nodeId }, 'Could not count trips');
        return { nodeId, recordCount: null, checkedAt: null };
      }
    }));
    return { nodes };
  });

  app.get('/recovery/logs', {
    schema: { querystring: Type.Object({
      ...pagination,
      sourceNode: Type.Optional(Type.Integer({ minimum: 1, maximum: 3 })),
    }) },
  }, async (request, reply) => {
    const { limit = 25, offset = 0, sourceNode = env.nodeId } = request.query;
    const nodeId = nodeIds.find((id) => id === sourceNode) ?? env.nodeId;
    try {
      const [rows] = await pools[nodeId].execute<RecoveryLogRow[]>(
        `SELECT LogID AS logId, TxnID AS transactionId, TargetNodeID AS targetNode,
                OperationType AS operation, Status AS status, \`Timestamp\` AS timestamp, UNIX_TIMESTAMP(\`Timestamp\`) AS timestampEpoch
         FROM Recovery_Log ORDER BY LogID DESC LIMIT ? OFFSET ?`,
        [limit + 1, offset],
      );
      return { sourceNode: nodeId, logs: rows.slice(0, limit), limit, offset, hasMore: rows.length > limit };
    } catch (error) {
      request.log.error({ err: error, nodeId }, 'Could not read recovery log');
      return reply.code(503).send({ error: 'RECOVERY_LOG_UNAVAILABLE', message: 'The recovery log is currently unavailable.' });
    }
  });

  const nodeIdSchema = Type.Union([Type.Literal(1), Type.Literal(2), Type.Literal(3)]);
  app.post('/test-lab/verify', {
    preHandler: requireTestLabAuth,
  }, async () => ({
    enabled: true,
    authorized: true,
    nodeId: env.nodeId,
  }));

  app.post('/recovery/sync', {
    preHandler: requireTestLabAuth,
    schema: { body: Type.Object({ sourceNode: nodeIdSchema, targetNode: nodeIdSchema }) },
  }, async (request, reply) => {
    const { sourceNode, targetNode } = request.body;
    if (sourceNode === targetNode) {
      return reply.code(400).send({ error: 'INVALID_RECOVERY_PAIR', message: 'Choose different source and target nodes.' });
    }
    try {
      return await replayRecovery(sourceNode, targetNode, request.log);
    } catch {
      return reply.code(503).send({
        error: 'RECOVERY_REPLAY_STOPPED',
        message: 'Replay stopped before the batch finished. Refresh the logs and retry when the target is ready.',
      });
    }
  });
};
