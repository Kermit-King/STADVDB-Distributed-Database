import { isNodeUnavailableError } from '../services/replication.js';
import { randomUUID } from 'node:crypto';
import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import type { onSendHookHandler } from 'fastify';
import type { RowDataPacket } from 'mysql2/promise';
import { Type } from '@sinclair/typebox';
import { env } from '../config/env.js';
import { pools } from '../db/pools.js';
import type { TxMetadata } from '../schemas/trips.js';

export const recordTripEvents: onSendHookHandler = async (request, reply, payload) => {
  if (typeof payload !== 'string' || reply.statusCode === 400 || request.method === 'OPTIONS') return;
  try {
    const result = JSON.parse(payload) as { meta?: TxMetadata; trip?: { trip_id: number }; deletedTripId?: number };
    const meta = result.meta;
    const id = meta?.txId ?? randomUUID();
    const tripId = result.trip?.trip_id ?? result.deletedTripId ?? (request.params as { tripId?: number } | undefined)?.tripId ?? null;
    const status = reply.statusCode;
    const completed = status < 400;
    const node = request.method === 'GET' ? meta?.targetNodes.at(-1) ?? env.nodeId : env.nodeId;
    const row = (kind: string, nodeId: number, outcome: string) =>
      [id, kind, request.method, tripId, env.nodeId, nodeId, outcome, status];
    const rows = [row('transaction', node, completed ? 'succeeded' : 'failed')];
    if (completed && request.method !== 'GET') {
      for (const target of new Set(meta?.replicatedNodes?.slice(1))) rows.push(row('replication', target, 'succeeded'));
      for (const target of new Set(meta?.pendingRecoveryNodes)) rows.push(row('replication', target, 'pending'));
    }
    await pools[env.nodeId].execute(
      `INSERT INTO Trip_Events (request_id, kind, operation, trip_id, coordinator_node, node_id, outcome, http_status)
       VALUES ${rows.map(() => '(?, ?, ?, ?, ?, ?, ?, ?)').join(', ')}`,
      rows.flat(),
    );
  } catch (err) {
    request.log.warn({ err }, 'Trip telemetry could not be recorded');
  }
};

const date = Type.String({ format: 'date' });
const nodeId = Type.Integer({ minimum: 1, maximum: 3 });
const eventColumns = `CAST(id AS CHAR) AS id, request_id AS transactionId, occurred_at AS timestamp, kind,
  operation, trip_id AS tripId, coordinator_node AS coordinatorNode, node_id AS nodeId, outcome, http_status AS httpStatus`;

interface DailyRow extends RowDataPacket {
  day: string;
  transactions: number;
  failures: number;
  replications: number;
}

export const telemetryRoutes: FastifyPluginAsyncTypebox = async (app) => {
  app.setErrorHandler((error, request, reply) => {
    if (isNodeUnavailableError(error)) {
      request.log.warn({ err: error, nodeId: env.nodeId }, 'Telemetry source unavailable');
      return reply.code(503).send({
        error: 'TELEMETRY_UNAVAILABLE',
        message: `Telemetry from Node ${env.nodeId} is temporarily unavailable.`,
      });
    }
    return reply.send(error);
  });

  app.get('/events', {
    schema: { querystring: Type.Object({
      kind: Type.Optional(Type.Union([Type.Literal('transaction'), Type.Literal('replication')])),
      nodeId: Type.Optional(nodeId),
      from: Type.Optional(date),
      to: Type.Optional(date),
      before: Type.Optional(Type.String({ pattern: '^[1-9][0-9]{0,19}$' })),
      limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 100, default: 25 })),
    }) },
  }, async (request, reply) => {
    const { kind, nodeId: node, from, to, before, limit = 25 } = request.query;
    if (from && to && from > to) return reply.code(400).send({ message: 'The start date must precede the end date.' });
    const filters: string[] = [];
    const values: (number | string)[] = [];
    if (kind) { filters.push('kind = ?'); values.push(kind); }
    if (node) { filters.push('node_id = ?'); values.push(node); }
    if (from) { filters.push('occurred_at >= ?'); values.push(from); }
    if (to) { filters.push('occurred_at < DATE_ADD(?, INTERVAL 1 DAY)'); values.push(to); }
    if (before) { filters.push('id < CAST(? AS UNSIGNED)'); values.push(before); }
    const [events] = await pools[env.nodeId].execute<(RowDataPacket & { id: string })[]>(
      `SELECT ${eventColumns} FROM Trip_Events ${filters.length ? `WHERE ${filters.join(' AND ')}` : ''}
       ORDER BY Trip_Events.id DESC LIMIT ?`, [...values, limit + 1],
    );
    return { servingNode: env.nodeId, events: events.slice(0, limit), nextCursor: events.length > limit ? events[limit - 1]?.id : null };
  });

  app.get('/metrics', {
    schema: { querystring: Type.Object({ nodeId, from: date, to: date }) },
  }, async (request, reply) => {
    const { nodeId: node, from, to } = request.query;
    const first = Date.parse(from);
    const days = (Date.parse(to) - first) / 86_400_000 + 1;
    if (!Number.isInteger(days) || days < 1 || days > 93) {
      return reply.code(400).send({ message: 'Choose a date range of 1 to 93 days.' });
    }
    const filter = 'WHERE node_id = ? AND occurred_at >= ? AND occurred_at < DATE_ADD(?, INTERVAL 1 DAY)';
    const [daily] = await pools[env.nodeId].execute<DailyRow[]>(
      `SELECT DATE(occurred_at) AS day, SUM(kind = 'transaction') AS transactions,
       SUM(kind = 'transaction' AND outcome = 'failed') AS failures,
       SUM(kind = 'replication' AND outcome = 'succeeded') AS replications
       FROM Trip_Events ${filter} GROUP BY DATE(occurred_at)`, [node, from, to],
    );
    const [activity] = await pools[env.nodeId].execute<RowDataPacket[]>(
      `SELECT ${eventColumns} FROM Trip_Events ${filter} ORDER BY Trip_Events.id DESC LIMIT 5`, [node, from, to],
    );
    const byDay = new Map(daily.map((row) => [row.day, row]));
    const series = Array.from({ length: days }, (_, index) => {
      const day = new Date(first + index * 86_400_000).toISOString().slice(0, 10);
      const row = byDay.get(day);
      return { day, transactions: Number(row?.transactions ?? 0), failures: Number(row?.failures ?? 0), replications: Number(row?.replications ?? 0) };
    });
    return {
      servingNode: env.nodeId, series, activity,
      transactions: series.reduce((sum, row) => sum + row.transactions, 0),
      failures: series.reduce((sum, row) => sum + row.failures, 0),
      replications: series.reduce((sum, row) => sum + row.replications, 0),
    };
  });
};
