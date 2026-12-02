import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from '@sinclair/typebox';
import type { RowDataPacket } from 'mysql2';
import { env } from '../config/env.js';
import { pools } from '../db/pools.js';

const pagination = {
  limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 100, default: 25 })),
  offset: Type.Optional(Type.Integer({ minimum: 0, maximum: 1_000_000, default: 0 })),
};
const nodeIds = [1, 2, 3] as const;

interface TripRow extends RowDataPacket {
  trip_id: number;
  pickup_date: string;
  pickup_borough: string;
  payment_method: string;
  total_amount: string;
  trip_distance: string;
}

interface RecoveryLogRow extends RowDataPacket {
  logId: number;
  transactionId: string;
  targetNode: string;
  operation: string;
  status: string | null;
  timestamp: string | null;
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
    const where = active.length ? `WHERE ${active.map(([column]) => `${column} = ?`).join(' AND ')}` : '';
    try {
      const [rows] = await pools[1].execute<TripRow[]>(
        `SELECT trip_id, pickup_date, pickup_borough, payment_method, total_amount, trip_distance
         FROM trips ${where} ORDER BY trip_id LIMIT ? OFFSET ?`,
        [...active.flatMap(([, value]) => value === undefined ? [] : [value]), limit + 1, offset],
      );
      return { trips: rows.slice(0, limit).map((row) => ({
        ...row, total_amount: Number(row.total_amount), trip_distance: Number(row.trip_distance),
      })), limit, offset, hasMore: rows.length > limit };
    } catch (error) {
      request.log.error({ err: error }, 'Could not list trips from Node 1');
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
                OperationType AS operation, Status AS status, \`Timestamp\` AS timestamp
         FROM Recovery_Log ORDER BY LogID DESC LIMIT ? OFFSET ?`,
        [limit + 1, offset],
      );
      return { sourceNode: nodeId, logs: rows.slice(0, limit), limit, offset, hasMore: rows.length > limit };
    } catch (error) {
      request.log.error({ err: error, nodeId }, 'Could not read recovery log');
      return reply.code(503).send({ error: 'RECOVERY_LOG_UNAVAILABLE', message: 'The recovery log is currently unavailable.' });
    }
  });
};
