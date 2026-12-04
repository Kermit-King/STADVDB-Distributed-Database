import './experiments/config.js';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import type { PoolConnection } from 'mysql2/promise';
import { afterAll, beforeAll, describe, it } from 'vitest';
import type { IsolationLevel } from '../src/config/env.js';
import { closeAllPools } from '../src/db/pools.js';
import {
  caseRecord, cleanup, consistent, emit, enabled, fixture, gate, preflight,
  read, recovery, release, repetitions, waitEvidence, write,
} from './experiments/harness.js';
import { assertDirectRead, assertWrite, classifyRead, type HttpEvidence } from './experiments/evidence.js';

const isolation: IsolationLevel = (process.env.EXPERIMENT_ISOLATION as IsolationLevel | undefined) ?? 'READ COMMITTED';
const hasWriteKey = Boolean(process.env.TEST_LAB_KEY);
describe.skipIf(!enabled)('Independent HTTP coordinators (application experiments)', () => {
  beforeAll(async () => {
    try {
      await preflight(true, hasWriteKey);
      if (!hasWriteKey) emit({ event: 'blocked', suite: 'distributed-writes', verdict: 'Inconclusive',
        cases: ['C2', 'C3-same', 'C3-different'], reason: 'TEST_LAB_KEY unavailable; protected writes not attempted' });
    }
    catch (error: any) { emit({ event: 'blocked', suite: 'distributed', verdict: 'Inconclusive', code: error.code ?? error.name }); throw error; }
  }, 90000);
  afterAll(closeAllPools);

  for (const fragment of [2, 3] as const) for (let run = 1; run <= repetitions; run++) {
    for (const caseId of ['C1', 'C2', 'C3-same', 'C3-different'] as const) {
      it.skipIf(caseId !== 'C1' && !hasWriteKey)(`${caseId} run ${run}: Node 1–${fragment}`, async () => {
        await caseRecord({ suite: 'distributed', caseId, run, fragment, requestedIsolation: isolation }, async record => {
          const f = await fixture(fragment);
          record.fixture = f;
          let lock: PoolConnection | undefined;
          const pending: Promise<HttpEvidence>[] = [];
          try {
            record.initialCopies = await consistent(f);
            record.initialRecovery = await recovery(f);
            if (caseId === 'C1') {
              const responses = await Promise.all([read(1, 1, f.id, isolation), read(fragment, fragment, f.id, isolation)]);
              record.requests = responses;
              assertDirectRead(responses[0]!, 1, 1, isolation);
              assertDirectRead(responses[1]!, fragment, fragment, isolation);
              assert.deepEqual(responses[0]!.body.trip, responses[1]!.body.trip);
            } else if (caseId === 'C2') {
              // Hold only the fragment row: the real writer updates Node 1 and then
              // waits here, leaving an actual uncommitted Node 1 version to read.
              lock = await gate(fragment, f.id);
              pending.push(write(1, f.id, isolation, { total_amount: 31 }));
              record.lockWait = await waitEvidence(fragment, f.id, 1);
              const during = await Promise.all([read(fragment, 1, f.id, isolation), read(fragment, fragment, f.id, isolation)]);
              record.readsWhileWriterBlocked = during;
              record.lockWaitAfterReads = await waitEvidence(fragment, f.id, 1);
              const continuousWait = record.lockWait.observed && record.lockWaitAfterReads.observed &&
                record.lockWait.rows.some((before: any) => record.lockWaitAfterReads.rows.some((after: any) => before.trx_id === after.trx_id));
              for (let index = 0; index < during.length; index++) {
                const r = during[index]!;
                assertDirectRead(r, fragment, index === 0 ? 1 : fragment, isolation);
                assert.equal(r.body.trip.total_amount, 10, 'RC read exposed an uncommitted value');
              }
              record.gateReleasedAt = performance.now();
              await release(lock); lock = undefined;
              const [result] = await Promise.all(pending);
              record.requests = [result, ...during];
              assertWrite(result!, 1, fragment, isolation);
              record.readTiming = during.map(r => ({
                requestRelation: classifyRead(r, result!),
                databaseRelation: continuousWait && r.end < record.gateReleasedAt ? 'during writer transaction blocked on fragment row (same InnoDB transaction before and after reads)' : 'unverified',
                value: r.body.trip.total_amount,
              }));
              record.inconclusive = !continuousWait;
              const final = await consistent(f);
              assert.equal(Number(final[0]!.rows[0]!.total_amount), 31);
            } else {
              // Two independent coordinators must both enter an actual InnoDB
              // lock wait on this fixture before the harness releases the gate.
              lock = await gate(1, f.id);
              pending.push(write(1, f.id, isolation, { total_amount: 41 }));
              pending.push(write(fragment, f.id, isolation,
                caseId === 'C3-same' ? { total_amount: 52 } : { trip_distance: 7 }));
              record.lockWait = await waitEvidence(1, f.id, 2);
              record.gateReleasedAt = performance.now();
              await release(lock); lock = undefined;
              const results = await Promise.all(pending);
              record.requests = results;
              assertWrite(results[0]!, 1, fragment, isolation);
              assertWrite(results[1]!, fragment, fragment, isolation);
              assert.notEqual(results[0]!.body.meta.txId, results[1]!.body.meta.txId);
              record.inconclusive = !record.lockWait.observed;
              const final = await consistent(f);
              const row = final[0]!.rows[0]!;
              if (caseId === 'C3-same') {
                assert.ok([41, 52].includes(Number(row.total_amount)));
                assert.deepEqual(results.map(r => r.body.trip.total_amount).sort(), [41, 52]);
              } else {
                assert.equal(Number(row.total_amount), 41);
                assert.equal(Number(row.trip_distance), 7, 'different-field committed change was lost');
              }
              record.commitOrder = 'not inferred from response completion order';
            }
            record.finalCopies = await consistent(f);
            record.finalRecovery = await recovery(f);
            assert.ok(record.finalRecovery.every((n: any) => n.rows.length === 0));
            record.retries = record.requests.filter((r: HttpEvidence) => r.write)
              .reduce((n: number, r: HttpEvidence) => n + Math.max(0, r.body.meta.attempts - 1), 0);
            record.effectiveApplicationIsolation = record.lockWait?.observed
              ? record.lockWait.rows.map((r: any) => ({ mysqlTransactionId: r.trx_id, isolation: r.trx_isolation_level })) : null;
            if (record.lockWait?.observed) assert.ok(record.lockWait.rows.every((r: any) => r.trx_isolation_level === isolation));
          } finally {
            await release(lock);
            // Resolve client promises; cleanup refuses deletion if any write
            // completion is ambiguous, since client abort cannot drain a server.
            await Promise.allSettled(pending);
            await cleanup(f);
          }
        });
      }, 90000);
    }
  }
});
