import Fastify from 'fastify';
import { afterEach, expect, it, vi } from 'vitest';
import { env } from '../src/config/env.js';
import { pools } from '../src/db/pools.js';
import { recordTripEvents, telemetryRoutes } from '../src/routes/telemetry.js';

afterEach(() => vi.restoreAllMocks());

it('records independent transaction, completed replica and pending replica outcomes', async () => {
  const execute = vi.spyOn(pools[env.nodeId], 'execute').mockResolvedValue([] as never);
  const app = Fastify();
  app.addHook('onSend', recordTripEvents);
  app.patch('/trips/:tripId', async () => ({
    trip: { trip_id: 17 },
    meta: { txId: 'trip-write', replicatedNodes: [1, 2], pendingRecoveryNodes: [3] },
  }));
  try {
    expect((await app.inject({ method: 'PATCH', url: '/trips/17' })).statusCode).toBe(200);
    expect(execute).toHaveBeenCalledOnce();
    expect(execute.mock.calls[0]?.[1]).toEqual([
      'trip-write', 'transaction', 'PATCH', 17, env.nodeId, env.nodeId, 'succeeded', 200,
      'trip-write', 'replication', 'PATCH', 17, env.nodeId, 2, 'succeeded', 200,
      'trip-write', 'replication', 'PATCH', 17, env.nodeId, 3, 'pending', 200,
    ]);
  } finally {
    await app.close();
  }
});

it('returns zero-filled daily metrics and only counts completed replications', async () => {
  const execute = vi.spyOn(pools[env.nodeId], 'execute')
    .mockResolvedValueOnce([[{ day: '2026-06-02', transactions: '5', failures: '1', replications: '2' }], []] as never)
    .mockResolvedValueOnce([[], []] as never);
  const app = Fastify();
  await app.register(telemetryRoutes);
  try {
    const result = await app.inject('/metrics?nodeId=2&from=2026-06-01&to=2026-06-02');
    expect(result.statusCode).toBe(200);
    expect(result.json()).toMatchObject({
      transactions: 5, failures: 1, replications: 2,
      series: [{ day: '2026-06-01', transactions: 0 }, { day: '2026-06-02', transactions: 5 }],
    });
    expect(execute.mock.calls[0]?.[0]).toContain("kind = 'replication' AND outcome = 'succeeded'");
    expect(execute.mock.calls[0]?.[1]).toEqual([2, '2026-06-01', '2026-06-02']);
  } finally {
    await app.close();
  }
});

it('returns 503 for a disconnected telemetry store and keeps unexpected errors as 500', async () => {
  const execute = vi.spyOn(pools[env.nodeId], 'execute')
    .mockRejectedValueOnce(Object.assign(new Error('Connection refused'), { code: 'ECONNREFUSED' }))
    .mockRejectedValueOnce(Object.assign(new Error('Connection refused'), { code: 'ECONNREFUSED' }))
    .mockRejectedValueOnce(Object.assign(new Error('SQL error'), { code: 'ER_BAD_FIELD_ERROR' }));
  const app = Fastify();
  await app.register(telemetryRoutes);
  try {
    for (const path of ['/events', '/metrics?nodeId=2&from=2026-06-01&to=2026-06-02']) {
      const response = await app.inject(path);
      expect(response.statusCode).toBe(503);
      expect(response.json().error).toBe('TELEMETRY_UNAVAILABLE');
    }
    expect((await app.inject('/events')).statusCode).toBe(500);
    expect(execute).toHaveBeenCalledTimes(3);
  } finally {
    await app.close();
  }
});
