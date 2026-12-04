import type { FastifyBaseLogger } from 'fastify';
import type { PoolConnection } from 'mysql2/promise';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app.js';
import type { NodeId } from '../src/config/env.js';
import { isRetryableMysqlError, NotFoundError } from '../src/services/concurrency.js';
import {
  insertRecoveryLogOnConnection,
  toRecoveryNodeName,
  type RecoveryLogEntry,
} from '../src/services/recoveryBridge.js';
import {
  getTargetNodesForDate,
  isNodeUnavailableError,
  PendingRecoveryConflictError,
  replicateDelete,
  replicateInsert,
  replicateUpdate,
  ReplicationUnavailableError,
} from '../src/services/replication.js';

function createMockLogger(): FastifyBaseLogger {
  return {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
    fatal: vi.fn(),
    trace: vi.fn(),
    child: vi.fn(),
    silent: vi.fn(),
    level: 'silent',
  } as unknown as FastifyBaseLogger;
}

interface MockConnState {
  conn: PoolConnection;
  queries: string[];
  executes: Array<{ sql: string; params: unknown[] }>;
  beginTransaction: ReturnType<typeof vi.fn>;
  commit: ReturnType<typeof vi.fn>;
  rollback: ReturnType<typeof vi.fn>;
  release: ReturnType<typeof vi.fn>;
}

function createMockConnection(
  executeImpl?: (sql: string, params?: unknown[]) => Promise<unknown>,
): MockConnState {
  const queries: string[] = [];
  const executes: Array<{ sql: string; params: unknown[] }> = [];

  const beginTransaction = vi.fn(async () => undefined);
  const commit = vi.fn(async () => undefined);
  const rollback = vi.fn(async () => undefined);
  const release = vi.fn(() => undefined);

  const query = vi.fn(async (sql: string) => {
    queries.push(sql);
    return [[], []];
  });

  const execute = vi.fn(async (sql: string, params: unknown[] = []) => {
    executes.push({ sql, params });
    if (executeImpl) {
      return executeImpl(sql, params);
    }
    if (sql.includes('FROM Recovery_Log')) {
      return [[], []];
    }
    if (sql.includes('FROM Recovery_Applied')) {
      return [[{ latestVersion: 0, latestAppliedAtMs: 0 }], []];
    }
    return [{ insertId: 100001, affectedRows: 1 }, []];
  });

  const conn = {
    query,
    execute,
    beginTransaction,
    commit,
    rollback,
    release,
  } as unknown as PoolConnection;

  return { conn, queries, executes, beginTransaction, commit, rollback, release };
}

function makeConnRefusedError(nodeId: NodeId): Error & { code: string; errno: number } {
  const err = new Error(`connect ECONNREFUSED node${nodeId}`) as Error & {
    code: string;
    errno: number;
  };
  err.code = 'ECONNREFUSED';
  err.errno = 2003;
  return err;
}

describe('Replication Service (Member 2)', () => {
  it('routes dates to the right target node pairs and recovery node names', () => {
    expect(getTargetNodesForDate('2026-06-01')).toEqual([1, 2]);
    expect(getTargetNodesForDate('2026-06-15')).toEqual([1, 2]);
    expect(getTargetNodesForDate('2026-06-16')).toEqual([1, 3]);
    expect(getTargetNodesForDate('2026-06-30')).toEqual([1, 3]);

    expect(toRecoveryNodeName(1)).toBe('node1');
    expect(toRecoveryNodeName(2)).toBe('node2');
    expect(toRecoveryNodeName(3)).toBe('node3');

    expect(isNodeUnavailableError(makeConnRefusedError(2))).toBe(true);
    expect(isNodeUnavailableError({ errno: 1213, code: 'ER_LOCK_DEADLOCK' })).toBe(false);
  });

  it('insertRecoveryLogOnConnection writes Member 3 Recovery_Log schema format', async () => {
    const mock = createMockConnection();
    await insertRecoveryLogOnConnection(mock.conn, {
      txId: 'tx-123',
      sourceNode: 1,
      targetNode: 2,
      operation: 'INSERT',
      rowData: { trip_id: 100001, pickup_date: '2026-06-10' },
    });

    expect(mock.executes).toHaveLength(1);
    expect(mock.executes[0]?.sql).toContain('INSERT INTO Recovery_Log');
    expect(mock.executes[0]?.params).toEqual([
      'tx-123',
      'node2',
      'INSERT',
      JSON.stringify({ trip_id: 100001, pickup_date: '2026-06-10' }),
    ]);
  });

  describe('replicateInsert', () => {
    it('synchronously commits INSERT to Node 1 and Node 2 for H1 dates', async () => {
      const node1 = createMockConnection(async () => [{ insertId: 100042, affectedRows: 1 }, []]);
      const node2 = createMockConnection();
      const recoveryLogs: RecoveryLogEntry[] = [];

      const result = await replicateInsert({
        trip: {
          pickup_date: '2026-06-10',
          pickup_borough: 'Manhattan',
          payment_method: 'Credit Card',
          total_amount: 25.5,
          trip_distance: 3.2,
        },
        logger: createMockLogger(),
        deps: {
          getConnection: async (id) => (id === 1 ? node1.conn : node2.conn),
          logPendingRecovery: async (_c, entry) => {
            recoveryLogs.push(entry);
          },
        },
      });

      expect(result.trip.trip_id).toBe(100042);
      expect(result.meta.targetNodes).toEqual([1, 2]);
      expect(result.meta.replicatedNodes).toEqual([1, 2]);
      expect(result.meta.pendingRecoveryNodes).toEqual([]);
      expect(node1.commit).toHaveBeenCalledTimes(1);
      expect(node2.commit).toHaveBeenCalledTimes(1);
      expect(node2.executes[0]?.params[0]).toBe(100042);
      expect(recoveryLogs).toHaveLength(0);
      expect(node1.release).toHaveBeenCalledTimes(1);
      expect(node2.release).toHaveBeenCalledTimes(1);
    });

    it('synchronously commits INSERT to Node 1 and Node 3 for H2 dates', async () => {
      const node1 = createMockConnection(async () => [{ insertId: 100099, affectedRows: 1 }, []]);
      const node3 = createMockConnection();
      const getConnection = vi.fn(async (id: NodeId) => (id === 1 ? node1.conn : node3.conn));

      const result = await replicateInsert({
        trip: {
          pickup_date: '2026-06-20',
          pickup_borough: 'Queens',
          payment_method: 'Cash',
          total_amount: 42.0,
          trip_distance: 8.1,
        },
        logger: createMockLogger(),
        deps: { getConnection },
      });

      expect(getConnection).toHaveBeenCalledWith(1);
      expect(getConnection).toHaveBeenCalledWith(3);
      expect(result.meta.replicatedNodes).toEqual([1, 3]);
      expect(node1.commit).toHaveBeenCalledTimes(1);
      expect(node3.commit).toHaveBeenCalledTimes(1);
    });

    it('rolls back both nodes on a SQL constraint error without writing Recovery_Log', async () => {
      const node1 = createMockConnection(async () => [{ insertId: 100050, affectedRows: 1 }, []]);
      const node2 = createMockConnection(async () => {
        const err = new Error('Duplicate entry') as Error & { errno: number };
        err.errno = 1062;
        throw err;
      });
      const logPendingRecovery = vi.fn();

      await expect(
        replicateInsert({
          trip: {
            pickup_date: '2026-06-05',
            pickup_borough: 'Brooklyn',
            payment_method: 'Cash',
            total_amount: 18.0,
            trip_distance: 2.0,
          },
          logger: createMockLogger(),
          deps: {
            getConnection: async (id) => (id === 1 ? node1.conn : node2.conn),
            logPendingRecovery,
          },
        }),
      ).rejects.toThrow('Duplicate entry');

      expect(node1.rollback).toHaveBeenCalledTimes(1);
      expect(node2.rollback).toHaveBeenCalledTimes(1);
      expect(node1.commit).not.toHaveBeenCalled();
      expect(node2.commit).not.toHaveBeenCalled();
      expect(logPendingRecovery).not.toHaveBeenCalled();
    });

    it('falls back to Node 1 + Recovery_Log when fragment node is down', async () => {
      const node1 = createMockConnection(async () => [{ insertId: 100101, affectedRows: 1 }, []]);
      const recoveryLogs: RecoveryLogEntry[] = [];

      const result = await replicateInsert({
        trip: {
          pickup_date: '2026-06-12',
          pickup_borough: 'Bronx',
          payment_method: 'Cash',
          total_amount: 15.25,
          trip_distance: 1.9,
        },
        logger: createMockLogger(),
        deps: {
          getConnection: async (id) => {
            if (id === 1) return node1.conn;
            throw makeConnRefusedError(id);
          },
          logPendingRecovery: async (_c, entry) => {
            recoveryLogs.push(entry);
          },
        },
      });

      expect(result.trip.trip_id).toBe(100101);
      expect(result.meta.replicatedNodes).toEqual([1]);
      expect(result.meta.pendingRecoveryNodes).toEqual([2]);
      expect(node1.commit).toHaveBeenCalledTimes(1);
      expect(recoveryLogs).toHaveLength(1);
      expect(recoveryLogs[0]).toMatchObject({
        sourceNode: 1,
        targetNode: 2,
        operation: 'INSERT',
        rowData: { trip_id: 100101, pickup_date: '2026-06-12' },
      });
    });

    it('falls back to fragment node + Recovery_Log when Node 1 is down', async () => {
      const node2 = createMockConnection(async () => [{ insertId: 100202, affectedRows: 1 }, []]);
      const recoveryLogs: RecoveryLogEntry[] = [];

      const result = await replicateInsert({
        trip: {
          pickup_date: '2026-06-03',
          pickup_borough: 'Manhattan',
          payment_method: 'Credit Card',
          total_amount: 31.0,
          trip_distance: 4.5,
        },
        logger: createMockLogger(),
        deps: {
          getConnection: async (id) => {
            if (id === 2) return node2.conn;
            throw makeConnRefusedError(id);
          },
          logPendingRecovery: async (_c, entry) => {
            recoveryLogs.push(entry);
          },
        },
      });

      expect(result.meta.replicatedNodes).toEqual([2]);
      expect(result.meta.pendingRecoveryNodes).toEqual([1]);
      expect(node2.commit).toHaveBeenCalledTimes(1);
      expect(recoveryLogs[0]).toMatchObject({
        sourceNode: 2,
        targetNode: 1,
        operation: 'INSERT',
      });
    });

    it('throws ReplicationUnavailableError when both target nodes are down', async () => {
      await expect(
        replicateInsert({
          trip: {
            pickup_date: '2026-06-03',
            pickup_borough: 'Manhattan',
            payment_method: 'Cash',
            total_amount: 12.0,
            trip_distance: 1.0,
          },
          logger: createMockLogger(),
          deps: {
            getConnection: async (id) => {
              throw makeConnRefusedError(id);
            },
          },
        }),
      ).rejects.toBeInstanceOf(ReplicationUnavailableError);
    });
  });

  describe('replicateUpdate', () => {
    const sampleH1Row = {
      trip_id: 500,
      pickup_date: '2026-06-10',
      pickup_borough: 'Manhattan',
      payment_method: 'Cash',
      total_amount: '20.00',
      trip_distance: '2.50',
    };

    it('synchronously updates Node 1 and fragment node in Node 1-first lock order', async () => {
      const node1 = createMockConnection(async (sql) => {
        if (sql.includes('FROM trips')) return [[sampleH1Row], []];
        if (sql.includes('FROM Recovery_Log')) return [[], []];
        if (sql.includes('FROM Recovery_Applied')) return [[{ latestVersion: 0, latestAppliedAtMs: 0 }], []];
        return [{ affectedRows: 1 }, []];
      });
      const node2 = createMockConnection(async (sql) => {
        if (sql.includes('FROM trips')) return [[sampleH1Row], []];
        if (sql.includes('FROM Recovery_Log')) return [[], []];
        if (sql.includes('FROM Recovery_Applied')) return [[{ latestVersion: 0, latestAppliedAtMs: 0 }], []];
        return [{ affectedRows: 1 }, []];
      });

      const result = await replicateUpdate({
        tripId: 500,
        patch: { total_amount: 29.75, payment_method: 'Credit Card' },
        logger: createMockLogger(),
        deps: {
          getConnection: async (id) => (id === 1 ? node1.conn : node2.conn),
        },
      });

      expect(result.trip.total_amount).toBe(29.75);
      expect(result.trip.payment_method).toBe('Credit Card');
      expect(result.meta.replicatedNodes).toEqual([1, 2]);
      expect(result.meta.pendingRecoveryNodes).toEqual([]);
      expect(node1.commit).toHaveBeenCalledTimes(1);
      expect(node2.commit).toHaveBeenCalledTimes(1);
      expect(node1.executes.some((e) => e.sql.includes('INSERT INTO Recovery_Applied'))).toBe(true);
      expect(node2.executes.some((e) => e.sql.includes('INSERT INTO Recovery_Applied'))).toBe(true);
    });

    it('migrates row across fragments when pickup_date crosses 2026-06-15 / 2026-06-16', async () => {
      const node1 = createMockConnection(async (sql) => {
        if (sql.includes('FROM trips')) return [[sampleH1Row], []];
        if (sql.includes('FROM Recovery_Log')) return [[], []];
        if (sql.includes('FROM Recovery_Applied')) return [[{ latestVersion: 0, latestAppliedAtMs: 0 }], []];
        return [{ affectedRows: 1 }, []];
      });
      const node2 = createMockConnection();
      const node3 = createMockConnection();

      const result = await replicateUpdate({
        tripId: 500,
        patch: { pickup_date: '2026-06-20' },
        logger: createMockLogger(),
        deps: {
          getConnection: async (id) => {
            if (id === 1) return node1.conn;
            if (id === 2) return node2.conn;
            return node3.conn;
          },
        },
      });

      expect(result.trip.pickup_date).toBe('2026-06-20');
      expect(result.meta.targetNodes).toEqual([1, 2, 3]);
      expect(result.meta.replicatedNodes).toEqual([1, 2, 3]);
      expect(node2.executes.some((e) => e.sql.includes('DELETE FROM trips'))).toBe(true);
      expect(node3.executes.some((e) => e.sql.includes('INSERT INTO trips'))).toBe(true);
      expect(node1.commit).toHaveBeenCalledTimes(1);
      expect(node2.commit).toHaveBeenCalledTimes(1);
      expect(node3.commit).toHaveBeenCalledTimes(1);
    });

    it('logs UPDATE to Recovery_Log when fragment node is unreachable', async () => {
      const node1 = createMockConnection(async (sql) => {
        if (sql.includes('FROM trips')) return [[sampleH1Row], []];
        if (sql.includes('FROM Recovery_Applied')) return [[{ latestVersion: 10, latestAppliedAtMs: 0 }], []];
        return [{ affectedRows: 1 }, []];
      });
      const recoveryLogs: RecoveryLogEntry[] = [];

      const result = await replicateUpdate({
        tripId: 500,
        patch: { total_amount: 33.5 },
        logger: createMockLogger(),
        deps: {
          getConnection: async (id) => {
            if (id === 1) return node1.conn;
            throw makeConnRefusedError(id);
          },
          logPendingRecovery: async (_c, entry) => {
            recoveryLogs.push(entry);
          },
        },
      });

      expect(result.meta.replicatedNodes).toEqual([1]);
      expect(result.meta.pendingRecoveryNodes).toEqual([2]);
      expect(recoveryLogs[0]).toMatchObject({
        sourceNode: 1,
        targetNode: 2,
        operation: 'UPDATE',
        rowData: { trip_id: 500, total_amount: 33.5 },
      });
      expect(recoveryLogs[0]?.version).toBeGreaterThan(10);
    });

    it('blocks newer UPDATE when older recovery entries remain pending between reachable nodes', async () => {
      const node1 = createMockConnection(async (sql) => {
        if (sql.includes('FROM trips')) return [[sampleH1Row], []];
        if (sql.includes('FROM Recovery_Log')) return [[], []];
        return [{ affectedRows: 1 }, []];
      });
      const node2 = createMockConnection(async (sql) => {
        if (sql.includes('FROM Recovery_Log')) return [[{ LogID: 77 }], []];
        return [{ affectedRows: 1 }, []];
      });

      await expect(
        replicateUpdate({
          tripId: 500,
          patch: { total_amount: 300 },
          logger: createMockLogger(),
          deps: {
            getConnection: async (id) => (id === 1 ? node1.conn : node2.conn),
          },
        }),
      ).rejects.toBeInstanceOf(PendingRecoveryConflictError);

      expect(node1.commit).not.toHaveBeenCalled();
      expect(node2.commit).not.toHaveBeenCalled();
      expect(node1.rollback).toHaveBeenCalledTimes(1);
      expect(node1.executes.some((e) => e.sql.startsWith('UPDATE trips'))).toBe(false);
    });

    it('throws NotFoundError and rolls back when trip does not exist', async () => {
      const node1 = createMockConnection(async () => [[], []]);

      await expect(
        replicateUpdate({
          tripId: 999999,
          patch: { total_amount: 10 },
          logger: createMockLogger(),
          deps: { getConnection: async () => node1.conn },
        }),
      ).rejects.toBeInstanceOf(NotFoundError);

      expect(node1.rollback).toHaveBeenCalled();
    });

    it('propagates caller txId and attempt number for Member 1 retry loop', async () => {
      const node1 = createMockConnection(async (sql) => {
        if (sql.includes('FROM trips')) return [[sampleH1Row], []];
        if (sql.includes('FROM Recovery_Log')) return [[], []];
        if (sql.includes('FROM Recovery_Applied')) return [[{ latestVersion: 0, latestAppliedAtMs: 0 }], []];
        return [{ affectedRows: 1 }, []];
      });
      const node2 = createMockConnection(async (sql) => {
        if (sql.includes('FROM trips')) return [[sampleH1Row], []];
        if (sql.includes('FROM Recovery_Log')) return [[], []];
        if (sql.includes('FROM Recovery_Applied')) return [[{ latestVersion: 0, latestAppliedAtMs: 0 }], []];
        return [{ affectedRows: 1 }, []];
      });

      const result = await replicateUpdate({
        tripId: 500,
        txId: 'custom-tx-retry-2',
        attempt: 2,
        patch: { total_amount: 40.0 },
        logger: createMockLogger(),
        deps: { getConnection: async (id) => (id === 1 ? node1.conn : node2.conn) },
      });

      expect(result.meta.txId).toBe('custom-tx-retry-2');
      expect(result.meta.attempts).toBe(2);
    });

    it('rolls back both nodes and rethrows retryable lock errors (1213/1205) without Recovery_Log', async () => {
      const node1 = createMockConnection(async (sql) => {
        if (sql.includes('FROM trips')) return [[sampleH1Row], []];
        if (sql.includes('FROM Recovery_Log')) return [[], []];
        if (sql.includes('FROM Recovery_Applied')) return [[{ latestVersion: 0, latestAppliedAtMs: 0 }], []];
        return [{ affectedRows: 1 }, []];
      });
      const node2 = createMockConnection(async (sql) => {
        if (sql.includes('FROM Recovery_Log')) return [[], []];
        const err = new Error('Lock wait timeout exceeded') as Error & { errno: number };
        err.errno = 1205;
        throw err;
      });
      const logPendingRecovery = vi.fn();

      let caught: unknown;
      try {
        await replicateUpdate({
          tripId: 500,
          patch: { total_amount: 45.0 },
          logger: createMockLogger(),
          deps: {
            getConnection: async (id) => (id === 1 ? node1.conn : node2.conn),
            logPendingRecovery,
          },
        });
      } catch (err) {
        caught = err;
      }

      expect(isRetryableMysqlError(caught)).toBe(true);
      expect(node1.rollback).toHaveBeenCalledTimes(1);
      expect(node2.rollback).toHaveBeenCalledTimes(1);
      expect(logPendingRecovery).not.toHaveBeenCalled();
    });
  });

  describe('replicateDelete', () => {
    const sampleH2Row = {
      trip_id: 18000,
      pickup_date: '2026-06-22',
      pickup_borough: 'Queens',
      payment_method: 'Credit Card',
      total_amount: '55.00',
      trip_distance: '10.20',
    };

    it('synchronously deletes from Node 1 and Node 3 for H2 trips', async () => {
      const node1 = createMockConnection(async (sql) => {
        if (sql.includes('FROM trips')) return [[sampleH2Row], []];
        if (sql.includes('FROM Recovery_Log')) return [[], []];
        if (sql.includes('FROM Recovery_Applied')) return [[{ latestVersion: 0, latestAppliedAtMs: 0 }], []];
        return [{ affectedRows: 1 }, []];
      });
      const node3 = createMockConnection(async (sql) => {
        if (sql.includes('FROM trips')) return [[sampleH2Row], []];
        if (sql.includes('FROM Recovery_Log')) return [[], []];
        if (sql.includes('FROM Recovery_Applied')) return [[{ latestVersion: 0, latestAppliedAtMs: 0 }], []];
        return [{ affectedRows: 1 }, []];
      });

      const result = await replicateDelete({
        tripId: 18000,
        logger: createMockLogger(),
        deps: {
          getConnection: async (id) => (id === 1 ? node1.conn : node3.conn),
        },
      });

      expect(result.deletedTripId).toBe(18000);
      expect(result.meta.replicatedNodes).toEqual([1, 3]);
      expect(result.meta.pendingRecoveryNodes).toEqual([]);
      expect(node1.commit).toHaveBeenCalledTimes(1);
      expect(node3.commit).toHaveBeenCalledTimes(1);
    });

    it('blocks DELETE when older recovery entries remain pending between reachable nodes', async () => {
      const node1 = createMockConnection(async (sql) => {
        if (sql.includes('FROM trips')) return [[sampleH2Row], []];
        if (sql.includes('FROM Recovery_Log')) return [[{ LogID: 91 }], []];
        return [{ affectedRows: 1 }, []];
      });
      const node3 = createMockConnection(async (sql) => {
        if (sql.includes('FROM Recovery_Log')) return [[], []];
        return [{ affectedRows: 1 }, []];
      });

      await expect(
        replicateDelete({
          tripId: 18000,
          logger: createMockLogger(),
          deps: {
            getConnection: async (id) => (id === 1 ? node1.conn : node3.conn),
          },
        }),
      ).rejects.toBeInstanceOf(PendingRecoveryConflictError);

      expect(node1.commit).not.toHaveBeenCalled();
      expect(node3.commit).not.toHaveBeenCalled();
      expect(node1.rollback).toHaveBeenCalledTimes(1);
    });

    it('falls back to Node 1 + Recovery_Log when fragment node is down', async () => {
      const node1 = createMockConnection(async (sql) => {
        if (sql.includes('FROM trips')) return [[sampleH2Row], []];
        if (sql.includes('FROM Recovery_Applied')) return [[{ latestVersion: 0, latestAppliedAtMs: 0 }], []];
        return [{ affectedRows: 1 }, []];
      });
      const recoveryLogs: RecoveryLogEntry[] = [];

      const result = await replicateDelete({
        tripId: 18000,
        logger: createMockLogger(),
        deps: {
          getConnection: async (id) => {
            if (id === 1) return node1.conn;
            throw makeConnRefusedError(id);
          },
          logPendingRecovery: async (_c, entry) => {
            recoveryLogs.push(entry);
          },
        },
      });

      expect(result.meta.replicatedNodes).toEqual([1]);
      expect(result.meta.pendingRecoveryNodes).toEqual([3]);
      expect(recoveryLogs[0]).toMatchObject({
        sourceNode: 1,
        targetNode: 3,
        operation: 'DELETE',
        rowData: { trip_id: 18000 },
      });
    });

    it('falls back to fragment node + Recovery_Log when Node 1 is down', async () => {
      const node2 = createMockConnection(async () => [[], []]);
      const node3 = createMockConnection(async (sql) => {
        if (sql.includes('FROM trips')) return [[sampleH2Row], []];
        if (sql.includes('FROM Recovery_Applied')) return [[{ latestVersion: 0, latestAppliedAtMs: 0 }], []];
        return [{ affectedRows: 1 }, []];
      });
      const recoveryLogs: RecoveryLogEntry[] = [];

      const result = await replicateDelete({
        tripId: 18000,
        logger: createMockLogger(),
        deps: {
          getConnection: async (id) => {
            if (id === 1) throw makeConnRefusedError(1);
            return id === 2 ? node2.conn : node3.conn;
          },
          logPendingRecovery: async (_c, entry) => {
            recoveryLogs.push(entry);
          },
        },
      });

      expect(result.meta.replicatedNodes).toEqual([3]);
      expect(result.meta.pendingRecoveryNodes).toEqual([1]);
      expect(node3.commit).toHaveBeenCalledTimes(1);
      expect(recoveryLogs[0]).toMatchObject({
        sourceNode: 3,
        targetNode: 1,
        operation: 'DELETE',
        rowData: { trip_id: 18000 },
      });
    });
  });

  describe('POST /api/trips validation', () => {
    it('rejects invalid pickup_date format with 400', async () => {
      const app = await buildApp();
      const res = await app.inject({
        method: 'POST',
        url: '/api/trips',
        payload: {
          pickup_date: '06-10-2026',
          pickup_borough: 'Manhattan',
          payment_method: 'Cash',
          total_amount: 20,
          trip_distance: 2.5,
        },
      });
      expect(res.statusCode).toBe(400);
      await app.close();
    });
  });
});
