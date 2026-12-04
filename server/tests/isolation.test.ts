import './experiments/config.js';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import type { PoolConnection } from 'mysql2/promise';
import { afterAll, beforeAll, describe, it } from 'vitest';
import { closeAllPools } from '../src/db/pools.js';
import {
  caseRecord, cleanup, connect, consistent, emit, enabled, errorCode, fixture,
  levels, preflight, recovery, release, repetitions, session, sql, waitEvidence,
} from './experiments/harness.js';

describe.skipIf(!enabled)('Supplementary DBMS session isolation (not distributed application tests)', () => {
  beforeAll(async () => {
    try { await preflight(false); }
    catch (error: any) { emit({ event: 'blocked', suite: 'isolation', verdict: 'Inconclusive', code: error.code ?? error.name }); throw error; }
  }, 90000);
  afterAll(closeAllPools);
  for (const isolation of levels) for (const fragment of [2, 3] as const) {
    for (let run = 1; run <= repetitions; run++) for (const caseId of ['I1', 'I2'] as const) {
      it(`${caseId}: ${isolation}, run ${run}, fixture pair 1–${fragment}`, async () => {
        await caseRecord({ suite: 'isolation', caseId, run, fragment, physicalDatabase: 1,
          actualCoordinator: 'none: direct independent DB connections', requestedIsolation: isolation }, async record => {
          const f = await fixture(fragment);
          record.fixture = f;
          let a: PoolConnection | undefined;
          let b: PoolConnection | undefined;
          let pending: Promise<any> | undefined;
          record.statementTimings = [];
          const statement = async (conn: PoolConnection, text: string, values: any[] = []) => {
            const start = performance.now();
            try {
              const rows = await sql(conn, text, values);
              record.statementTimings.push({ connectionId: conn.threadId, statement: text, start, end: performance.now() });
              return rows;
            } catch (error) {
              record.statementTimings.push({ connectionId: conn.threadId, statement: text, start, end: performance.now(), error: errorCode(error) });
              throw error;
            }
          };
          try {
            record.initialCopies = await consistent(f);
            a = await connect(1); b = await connect(1);
            record.sessions = { a: await session(a, isolation), b: await session(b, isolation) };
            // An expected statement-level timeout can prove blocking when this
            // account lacks PROCESS/performance_schema observation privileges.
            if (isolation === 'SERIALIZABLE') await sql(b, 'SET SESSION innodb_lock_wait_timeout = 1');
            await statement(a, 'START TRANSACTION'); await statement(b, 'START TRANSACTION');
            const select = (c: PoolConnection) => statement(c, 'SELECT total_amount FROM trips WHERE trip_id=?', [f.id]);
            if (caseId === 'I1') {
              await statement(a, 'UPDATE trips SET total_amount=25 WHERE trip_id=?', [f.id]);
              const start = performance.now();
              let settled = false;
              pending = select(b).then(rows => ({ rows, end: performance.now() }), error => ({ error: errorCode(error), end: performance.now() }))
                .then(result => { settled = true; return result; });
              if (isolation === 'SERIALIZABLE') {
                record.lockWait = await waitEvidence(1, f.id, 1, 1800, [record.sessions.b.connectionId]);
                record.readPendingBeforeRollback = !settled;
                if (!record.lockWait.observed) {
                  const blocked = await pending;
                  record.firstReadAttempt = { start, ...blocked, durationMs: blocked.end - start };
                  if (blocked.error?.errno !== 1205) {
                    record.inconclusive = true;
                  } else {
                    record.waitInspection = record.lockWait;
                    record.lockWait = { observed: true, source: 'statement-level InnoDB lock timeout', errno: 1205,
                      durationMs: blocked.end - start, rows: [] };
                  }
                }
                record.rollbackAt = performance.now();
                await statement(a, 'ROLLBACK');
                if (record.firstReadAttempt?.error?.errno === 1205) {
                  record.probeRetries = 1;
                  pending = select(b).then(rows => ({ rows, end: performance.now() }), error => ({ error: errorCode(error), end: performance.now() }));
                }
              }
              const observed = await pending;
              record.read = { start, ...observed, durationMs: observed.end - start };
              if (observed.error) throw Object.assign(new Error('Reader infrastructure failure'), observed.error);
              const value = Number(observed.rows[0].total_amount);
              record.observedValue = value;
              assert.equal(value, isolation === 'READ UNCOMMITTED' ? 25 : 10);
              await statement(a, 'ROLLBACK'); await statement(b, 'COMMIT');
              if (isolation === 'SERIALIZABLE') {
                record.inconclusive ||= !record.lockWait.observed;
                assert.equal(record.readPendingBeforeRollback, true);
              }
              record.finalCopies = await consistent(f);
              assert.equal(Number(record.finalCopies[0].rows[0].total_amount), 10);
            } else {
              const [first] = await select(a);
              record.firstValue = Number(first!.total_amount);
              const start = performance.now();
              let settled = false;
              pending = (async () => {
                try {
                  await statement(b!, 'UPDATE trips SET total_amount=25 WHERE trip_id=?', [f.id]);
                  await statement(b!, 'COMMIT');
                  return { committed: true, start, end: performance.now() };
                } catch (error) { return { committed: false, error: errorCode(error), start, end: performance.now() }; }
              })().then(result => { settled = true; return result; });
              if (isolation === 'SERIALIZABLE') {
                record.lockWait = await waitEvidence(1, f.id, 1, 1800, [record.sessions.b.connectionId]);
                record.writePendingBeforeSecondRead = !settled;
                if (!record.lockWait.observed) {
                  record.firstWriteAttempt = await pending;
                  if (record.firstWriteAttempt.error?.errno === 1205) {
                    record.waitInspection = record.lockWait;
                    record.lockWait = { observed: true, source: 'statement-level InnoDB lock timeout', errno: 1205,
                      durationMs: record.firstWriteAttempt.end - start, rows: [] };
                  }
                }
              } else {
                record.writer = await pending;
                if (!record.writer.committed) throw Object.assign(new Error('Writer infrastructure failure'), record.writer.error);
              }
              const [second] = await select(a);
              record.secondValue = Number(second!.total_amount);
              assert.equal(record.firstValue, 10);
              assert.equal(record.secondValue, ['READ UNCOMMITTED', 'READ COMMITTED'].includes(isolation) ? 25 : 10);
              await statement(a, 'COMMIT');
              if (record.firstWriteAttempt?.error?.errno === 1205) {
                record.probeRetries = 1;
                pending = (async () => {
                  const retryStart = performance.now();
                  await statement(b!, 'UPDATE trips SET total_amount=25 WHERE trip_id=?', [f.id]);
                  await statement(b!, 'COMMIT');
                  return { committed: true, start: retryStart, end: performance.now() };
                })();
              }
              record.writer = await pending;
              if (!record.writer.committed) throw Object.assign(new Error('Writer infrastructure failure'), record.writer.error);
              if (isolation === 'SERIALIZABLE') {
                record.inconclusive = !record.lockWait.observed;
                assert.equal(record.writePendingBeforeSecondRead, true);
              }
              // B deliberately bypasses replication. Record that local committed
              // outcome before restoring both owned rows to their initial state.
              record.localFinal = await select(b);
              assert.equal(Number(record.localFinal[0].total_amount), 25);
            }
            record.retries = record.probeRetries ?? 0;
            record.finalRecovery = await recovery(f);
          } finally {
            // Release A before draining a potentially SERIALIZABLE-blocked B.
            try {
              if (a) await statement(a, 'ROLLBACK');
              if (pending) await pending;
            } finally {
              await release(a); await release(b);
              try {
                // Restore equivalent initial committed state on both physical copies.
                for (const node of f.nodes) {
                  const c = await connect(node);
                  try { await sql(c, 'UPDATE trips SET total_amount=10 WHERE trip_id=? AND pickup_borough=?', [f.id, f.marker]); }
                  finally { await release(c); }
                }
                record.restoredCopies = await consistent(f);
              } finally { await cleanup(f); }
            }
          }
        });
      }, 60000);
    }
  }
});
