import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { closeAllPools } from '../src/db/pools.js';

describe('DDBMS Server & Concurrency Control', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp();
  });

  afterAll(async () => {
    await app.close();
    await closeAllPools();
  });

  it('GET /health returns node identity and pool status', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body).toHaveProperty('nodeId');
    expect(body).toHaveProperty('isolationLevel');
    expect(body).toHaveProperty('nodes');
  });

  it('Case 1: concurrent reads on the same trip_id across nodes return consistent data', async () => {
    const tripId = 1; 
    const [r1, r2] = await Promise.all([
      app.inject({ method: 'GET', url: `/api/trips/${tripId}?sourceNode=1` }),
      app.inject({ method: 'GET', url: `/api/trips/${tripId}?sourceNode=2` }),
    ]);
    expect(r1.statusCode).toBe(200);
    expect(r2.statusCode).toBe(200);
    expect(r1.json().trip).toEqual(r2.json().trip);
  });

  it('Case 2: write + concurrent reads across 3 nodes maintain consistency', async () => {
    const tripId = 1; 
    const patch = { pickup_borough: 'Queens' };
    const [writeRes, readRes1, readRes2] = await Promise.all([
      app.inject({ method: 'PATCH', url: `/api/trips/${tripId}`, payload: patch }),
      app.inject({ method: 'GET', url: `/api/trips/${tripId}?sourceNode=1` }),
      app.inject({ method: 'GET', url: `/api/trips/${tripId}?sourceNode=2` }),
    ]);
    expect(writeRes.statusCode).toBe(200);
    expect(readRes1.statusCode).toBe(200);
    expect(readRes2.statusCode).toBe(200);
    const [after1, after2] = await Promise.all([
      app.inject({ method: 'GET', url: `/api/trips/${tripId}?sourceNode=1` }),
      app.inject({ method: 'GET', url: `/api/trips/${tripId}?sourceNode=2` }),
    ]);
    expect(after1.statusCode).toBe(200);
    expect(after2.statusCode).toBe(200);
    expect(after1.json().trip.pickup_borough).toEqual('Queens');
    expect(after2.json().trip.pickup_borough).toEqual('Queens');
  });

  it('Case 3: concurrent writes on the same trip_id prevent lost updates & deadlocks', async () => {
    const tripId = 1;
    const patch1 = { pickup_borough: 'Brooklyn' };
    const patch2 = { pickup_borough: 'Bronx' };

    const [writeRes1, writeRes2] = await Promise.all([
      app.inject({ method: 'PATCH', url: `/api/trips/${tripId}`, payload: patch1 }),
      app.inject({ method: 'PATCH', url: `/api/trips/${tripId}`, payload: patch2 }),
    ]);

    expect([200, 409]).toContain(writeRes1.statusCode);
    expect([200, 409]).toContain(writeRes2.statusCode);
    expect([writeRes1.statusCode, writeRes2.statusCode]).toContain(200);

    const [final1, final2] = await Promise.all([
      app.inject({ method: 'GET', url: `/api/trips/${tripId}?sourceNode=1` }),
      app.inject({ method: 'GET', url: `/api/trips/${tripId}?sourceNode=2` }),
    ]);
    expect(final1.json().trip.pickup_borough).toMatch(/Brooklyn|Bronx/);
    expect(final1.json().trip).toEqual(final2.json().trip);
  });
});
