import './experiments/config.js';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { afterAll, beforeAll, describe, it } from 'vitest';
import { closeAllPools } from '../src/db/pools.js';
import {
  caseRecord, cleanup, connect, consistent, emit, enabled, fixture, levels,
  positive, preflight, read, recovery, release, repetitions, requireSettledWrites, sql, write,
} from './experiments/harness.js';
import { assertDirectRead, assertWrite, summarize, type HttpEvidence } from './experiments/evidence.js';

const operationsPerClient = positive('BENCH_OPERATIONS_PER_CLIENT', 50);
const warmupPerClient = positive('BENCH_WARMUP_PER_CLIENT', 10);

describe.skipIf(!enabled || process.env.RUN_THROUGHPUT !== '1')('Controlled multi-coordinator throughput', () => {
  beforeAll(async () => {
    try { await preflight(true); }
    catch (error: any) { emit({ event: 'blocked', suite: 'throughput', verdict: 'Inconclusive', code: error.code ?? error.name,
      reason: !process.env.TEST_LAB_KEY ? 'TEST_LAB_KEY unavailable; measured workload not started' : 'preflight failed; measured workload not started' }); throw error; }
  }, 90000);
  afterAll(closeAllPools);
  for (let run = 1; run <= repetitions; run++) for (const clients of [5, 20]) {
    // Rotate level order by repetition to reduce systematic cache/order bias.
    const order = [...levels.slice((run - 1) % 4), ...levels.slice(0, (run - 1) % 4)];
    for (const isolation of order) for (const fragment of [2, 3] as const) {
      it(`${isolation}: ${clients} clients, run ${run}, Node 1–${fragment}`, async () => {
        await caseRecord({ suite: 'throughput', caseId: 'T1', run, clients, fragment, requestedIsolation: isolation,
          workload: { operationsPerClient, warmupPerClient, readWriteRatio: '80/20', mode: 'closed loop fixed operations; one hot replicated record' } }, async record => {
          const f = await fixture(fragment);
          record.fixture = f;
          const workload = async (count: number, phase: string) => {
            const start = performance.now();
            const batches = await Promise.all(Array.from({ length: clients }, async (_, client) => {
              const rows: HttpEvidence[] = [];
              for (let op = 0; op < count; op++) {
                const coordinator = ([1, 2, 3] as const)[(client + op) % 3]!;
                const r = op % 5 === 4
                  ? await write(coordinator, f.id, isolation, { total_amount: 20 + client + (op % 10) })
                  : await read(coordinator, op % 2 ? fragment : 1, f.id, isolation);
                rows.push(r);
              }
              return rows;
            }));
            const end = performance.now();
            const rows = batches.flat();
            // Write raw per-request evidence after measured time ends; file I/O
            // is excluded from request throughput and latency.
            emit({ event: 'workload', phase, caseId: 'T1', run, clients, fragment, isolation, fixtureId: f.id, start, end, requests: rows });
            return { rows, start, end, elapsedMs: end - start };
          };
          try {
            record.initialCopies = await consistent(f);
            const warmup = await workload(warmupPerClient, 'warmup');
            record.warmup = summarize(warmup.rows, warmup.elapsedMs, fragment);
            requireSettledWrites(f);
            // Reset both copies after warm-up and wait for all clients to drain.
            for (const node of f.nodes) {
              const c = await connect(node);
              try { await sql(c, 'UPDATE trips SET total_amount=10 WHERE trip_id=? AND pickup_borough=?', [f.id, f.marker]); }
              finally { await release(c); }
            }
            record.measuredInitialCopies = await consistent(f);
            const result = await workload(operationsPerClient, 'measured');
            record.metrics = summarize(result.rows, result.elapsedMs, fragment);
            record.measurement = { start: result.start, end: result.end, elapsedMs: result.elapsedMs };
            for (const r of result.rows.filter(r => r.write && r.status === 200)) {
              assertWrite(r, r.coordinator!, fragment, isolation);
            }
            for (const r of result.rows.filter(r => !r.write && r.status === 200)) {
              const source = Number(new URL('http://experiment' + r.path).searchParams.get('sourceNode'));
              assertDirectRead(r, r.coordinator!, source, isolation);
            }
            record.finalCopies = await consistent(f);
            record.finalRecovery = await recovery(f);
            assert.ok(record.finalRecovery.every((n: any) => n.rows.length === 0));
            const writes = result.rows.filter(r => r.write && r.status === 200);
            const finalValue = Number(record.finalCopies[0].rows[0].total_amount);
            assert.ok(writes.some(r => r.body.trip?.total_amount === finalValue), 'final state not an acknowledged write');
            record.inconclusive = record.metrics.failed > 0;
            record.retries = record.metrics.retriesObserved;
          } finally { await cleanup(f); }
        });
      }, 600000);
    }
  }
});
