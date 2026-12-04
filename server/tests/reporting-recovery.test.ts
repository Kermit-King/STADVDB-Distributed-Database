import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { pools } from '../src/db/pools.js';

const trip = {
  trip_id: 17, pickup_date: '2026-06-02', pickup_borough: 'Queens',
  payment_method: 'Cash', total_amount: '10.00', trip_distance: '2.10',
};

async function withApp(run: (app: Awaited<ReturnType<typeof buildApp>>) => Promise<void>) {
  const app = await buildApp();
  try {
    await run(app);
  } finally {
    await app.close();
  }
}

afterEach(() => vi.restoreAllMocks());

describe('read fallback', () => {
  it('uses another node when the preferred node has no matching row', async () => {
    vi.spyOn(pools[env.nodeId], 'execute').mockResolvedValue([] as never);
    const connection = (rows: typeof trip[]) => ({
      query: vi.fn(), beginTransaction: vi.fn(), execute: vi.fn().mockResolvedValue([rows]),
      commit: vi.fn(), rollback: vi.fn(), release: vi.fn(),
    });
    vi.spyOn(pools[3], 'getConnection').mockResolvedValue(connection([]) as never);
    vi.spyOn(pools[1], 'getConnection').mockRejectedValue(new Error('Node 1 unavailable'));
    vi.spyOn(pools[2], 'getConnection').mockResolvedValue(connection([trip]) as never);
    await withApp(async (app) => {
      const response = await app.inject('/api/trips/17?sourceNode=3');
      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({ trip: { trip_id: 17 }, meta: { targetNodes: [3, 1, 2], attempts: 3 } });
    });
  });

  it('merges partitions for pagination and returns an error for incomplete coverage', async () => {
    vi.spyOn(pools[1], 'execute').mockRejectedValue(new Error('Node 1 unavailable'));
    vi.spyOn(pools[2], 'execute').mockResolvedValue([[{ ...trip, trip_id: 1 }, { ...trip, trip_id: 3 }], []] as never);
    const late = vi.spyOn(pools[3], 'execute').mockResolvedValue([[{ ...trip, trip_id: 2 }, { ...trip, trip_id: 4 }], []] as never);
    await withApp(async (app) => {
      const page = await app.inject('/api/trips?limit=2&offset=1');
      expect(page.statusCode).toBe(200);
      expect(page.json()).toMatchObject({ trips: [{ trip_id: 2 }, { trip_id: 3 }], hasMore: true });
      late.mockRejectedValue(new Error('Node 3 unavailable'));
      expect((await app.inject('/api/trips')).statusCode).toBe(503);
      expect((await app.inject('/api/trips?pickupDate=2026-06-02')).statusCode).toBe(200);
    });
  });
});

describe('recovery replay', () => {
  it('does not reapply a committed destination change when the source status update fails', async () => {
    const entry = { logId: 123, transactionId: 'test-txn', operation: 'INSERT', payload: trip };
    let synced = false;
    let applied = false;
    let sourceUpdateAttempts = 0;
    const connection = () => ({
      query: vi.fn(), beginTransaction: vi.fn(), commit: vi.fn(), rollback: vi.fn(), release: vi.fn(),
    });
    const source = {
      ...connection(),
      execute: vi.fn(async (sql: string) => {
        if (sql.includes('FOR UPDATE')) return [synced ? [] : [entry]];
        if (++sourceUpdateAttempts === 1) throw new Error('Source status update failed');
        synced = true;
      }),
    };
    let pendingReceipt = false;
    const target = {
      ...connection(),
      commit: vi.fn(() => { applied ||= pendingReceipt; pendingReceipt = false; }),
      execute: vi.fn(async (sql: string) => {
        if (sql.startsWith('SELECT LogID')) return [applied ? [entry] : []];
        if (sql.includes('MAX(EntryVersion)')) return [[{ latestVersion: 0, latestAppliedAtMs: 0 }]];
        if (sql.includes('FROM trips')) return [[]];
        if (sql.startsWith('INSERT INTO Recovery_Applied')) pendingReceipt = true;
      }),
    };
    vi.spyOn(pools[1], 'getConnection').mockResolvedValue(source as never);
    vi.spyOn(pools[2], 'getConnection').mockResolvedValue(target as never);
    const mutableEnv = env as { testLabEnabled: boolean; testLabKey: string };
    const prevEnabled = mutableEnv.testLabEnabled;
    const prevKey = mutableEnv.testLabKey;
    mutableEnv.testLabEnabled = true;
    mutableEnv.testLabKey = 'test-recovery-key';

    try {
      await withApp(async (app) => {
        const request = {
          method: 'POST',
          url: '/api/recovery/sync',
          headers: { 'x-test-lab-key': 'test-recovery-key' },
          payload: { sourceNode: 1, targetNode: 2 },
        } as const;
        expect((await app.inject(request)).statusCode).toBe(503);
        expect(applied).toBe(true);
        expect(synced).toBe(false);
        const retry = await app.inject(request);
        expect(retry.statusCode).toBe(200);
        expect(retry.json()).toMatchObject({ success: true, syncedCount: 1, skippedCount: 0, hasMore: false });
        expect(target.execute.mock.calls.filter(([sql]) => sql.startsWith('INSERT INTO trips'))).toHaveLength(1);
      });
    } finally {
      mutableEnv.testLabEnabled = prevEnabled;
      mutableEnv.testLabKey = prevKey;
    }
  });

  it('skips superseded recovery updates when Recovery_Applied already has a newer version for the trip', async () => {
    const staleEntry = {
      logId: 201,
      transactionId: 'stale-txn',
      operation: 'UPDATE',
      payload: { trip_id: 17, total_amount: 200, _version: 1000 },
      timestampMs: 1000,
    };
    let synced = false;
    const connection = () => ({
      query: vi.fn(), beginTransaction: vi.fn(), commit: vi.fn(), rollback: vi.fn(), release: vi.fn(),
    });
    const source = {
      ...connection(),
      execute: vi.fn(async (sql: string) => {
        if (sql.includes('FOR UPDATE')) return [synced ? [] : [staleEntry]];
        if (sql.startsWith('UPDATE Recovery_Log')) synced = true;
        return [[]];
      }),
    };
    const target = {
      ...connection(),
      execute: vi.fn(async (sql: string) => {
        if (sql.startsWith('SELECT LogID')) return [[]];
        if (sql.includes('MAX(EntryVersion)')) return [[{ latestVersion: 2000, latestAppliedAtMs: 2000 }]];
        return [[]];
      }),
    };
    vi.spyOn(pools[2], 'getConnection').mockResolvedValue(source as never);
    vi.spyOn(pools[1], 'getConnection').mockResolvedValue(target as never);
    const mutableEnv = env as { testLabEnabled: boolean; testLabKey: string };
    const prevEnabled = mutableEnv.testLabEnabled;
    const prevKey = mutableEnv.testLabKey;
    mutableEnv.testLabEnabled = true;
    mutableEnv.testLabKey = 'test-recovery-key';

    try {
      await withApp(async (app) => {
        const res = await app.inject({
          method: 'POST',
          url: '/api/recovery/sync',
          headers: { 'x-test-lab-key': 'test-recovery-key' },
          payload: { sourceNode: 2, targetNode: 1 },
        });
        expect(res.statusCode).toBe(200);
        expect(res.json()).toMatchObject({ success: true, syncedCount: 0, skippedCount: 1, hasMore: false });
        expect(synced).toBe(true);
        expect(target.execute.mock.calls.filter(([sql]) => sql.startsWith('UPDATE trips'))).toHaveLength(0);
        const receiptCall = target.execute.mock.calls.find(([sql]) =>
          sql.includes('INSERT INTO Recovery_Applied'),
        );
        expect(receiptCall?.[1]).toEqual([2, 201, 'stale-txn', 17, 0]);
      });
    } finally {
      mutableEnv.testLabEnabled = prevEnabled;
      mutableEnv.testLabKey = prevKey;
    }
  });

  it('skips legacy unversioned recovery updates whose timestamp is older than Recovery_Applied.AppliedAt', async () => {
    const legacyStaleEntry = {
      logId: 202,
      transactionId: 'legacy-stale-txn',
      operation: 'UPDATE',
      payload: { trip_id: 17, total_amount: 150 },
      timestampMs: 1700000000000,
    };
    let synced = false;
    const connection = () => ({
      query: vi.fn(), beginTransaction: vi.fn(), commit: vi.fn(), rollback: vi.fn(), release: vi.fn(),
    });
    const source = {
      ...connection(),
      execute: vi.fn(async (sql: string) => {
        if (sql.includes('FOR UPDATE')) return [synced ? [] : [legacyStaleEntry]];
        if (sql.startsWith('UPDATE Recovery_Log')) synced = true;
        return [[]];
      }),
    };
    const target = {
      ...connection(),
      execute: vi.fn(async (sql: string) => {
        if (sql.startsWith('SELECT LogID')) return [[]];
        if (sql.includes('MAX(EntryVersion)')) {
          return [[{ latestVersion: 1700000005000, latestAppliedAtMs: 1700000005000 }]];
        }
        return [[]];
      }),
    };
    vi.spyOn(pools[2], 'getConnection').mockResolvedValue(source as never);
    vi.spyOn(pools[1], 'getConnection').mockResolvedValue(target as never);
    const mutableEnv = env as { testLabEnabled: boolean; testLabKey: string };
    const prevEnabled = mutableEnv.testLabEnabled;
    const prevKey = mutableEnv.testLabKey;
    mutableEnv.testLabEnabled = true;
    mutableEnv.testLabKey = 'test-recovery-key';

    try {
      await withApp(async (app) => {
        const res = await app.inject({
          method: 'POST',
          url: '/api/recovery/sync',
          headers: { 'x-test-lab-key': 'test-recovery-key' },
          payload: { sourceNode: 2, targetNode: 1 },
        });
        expect(res.statusCode).toBe(200);
        expect(res.json()).toMatchObject({ success: true, syncedCount: 0, skippedCount: 1, hasMore: false });
        expect(synced).toBe(true);
        expect(target.execute.mock.calls.filter(([sql]) => sql.startsWith('UPDATE trips'))).toHaveLength(0);
      });
    } finally {
      mutableEnv.testLabEnabled = prevEnabled;
      mutableEnv.testLabKey = prevKey;
    }
  });
});
