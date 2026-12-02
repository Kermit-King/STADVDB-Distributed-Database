import { describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';

describe('DDBMS Server & Concurrency Control', () => {
  it('GET /health returns node identity and pool status', async () => {
    const app = await buildApp();
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body).toHaveProperty('nodeId');
    expect(body).toHaveProperty('isolationLevel');
    expect(body).toHaveProperty('nodes');
    await app.close();
  });

  /**
   * TODO (Role 1 — Your Test Cases, run >= 3x each):
   * - Case 1: Concurrent transactions in 2+ nodes reading the same trip_id.
   * - Case 2: At least one write (PATCH/DELETE) + concurrent reads of the same trip_id across nodes.
   * - Case 3: Concurrent writes (PATCH/DELETE) of the same trip_id across 2+ nodes
   *           (verify no lost updates, Node 1-first lock order prevents deadlocks, and retries/timeouts behave cleanly).
   */
});
