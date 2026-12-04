import './experiments/config.js';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { PoolConnection } from 'mysql2/promise';
import { afterAll, beforeAll, describe, it } from 'vitest';
import type { IsolationLevel, NodeId } from '../src/config/env.js';
import { closeAllPools } from '../src/db/pools.js';
import {
  caseRecord, cleanup, connect, consistent, copies, delay, emit, enabled, endpoints,
  fixture, gate, http, preflight, read, recovery, release, repetitions, sql, waitEvidence, write,
  type Fixture,
} from './experiments/harness.js';
import { assertWrite } from './experiments/evidence.js';

const execFileAsync = promisify(execFile);
const runRecoveryConcurrency = enabled && process.env.RUN_RECOVERY_CONCURRENCY === '1';
const isolation: IsolationLevel = (process.env.EXPERIMENT_ISOLATION as IsolationLevel | undefined) ?? 'READ COMMITTED';
const defaultSshHost = process.env.SSH_HOST ?? new URL(endpoints[1]).hostname;
const sshPorts: Record<NodeId, string> = {
  1: process.env.NODE1_SSH_PORT ?? '20214',
  2: process.env.NODE2_SSH_PORT ?? '20215',
  3: process.env.NODE3_SSH_PORT ?? '20216',
};
const sshHosts: Record<NodeId, string> = {
  1: process.env.NODE1_SSH_HOST ?? defaultSshHost,
  2: process.env.NODE2_SSH_HOST ?? defaultSshHost,
  3: process.env.NODE3_SSH_HOST ?? defaultSshHost,
};

async function runSsh(node: NodeId, command: string) {
  return execFileAsync('ssh', [
    '-o', 'BatchMode=yes',
    '-o', 'ConnectTimeout=10',
    '-p', sshPorts[node],
    `root@${sshHosts[node]}`,
    command,
  ], { timeout: 30000 });
}

async function setMysqlState(node: NodeId, action: 'stop' | 'start', observerCoordinator: NodeId) {
  await runSsh(node, `systemctl ${action} mysql`);
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    const h = await http(observerCoordinator, '/health');
    const dbOk = h.status === 200 ? h.body?.nodes?.[node]?.ok : undefined;
    if (action === 'stop' && dbOk === false) {
      return h;
    }
    if (action === 'start' && dbOk === true) {
      // Also confirm direct test runner pool connection works before proceeding.
      try {
        const c = await connect(node);
        try { await sql(c, 'SELECT 1'); } finally { await release(c); }
        return h;
      } catch {
        // Wait briefly for external port forwarding / MySQL warmup.
      }
    }
    await delay(400);
  }
  throw new Error(`Timed out waiting for Node ${node} MySQL to ${action}`);
}

async function readRecoveryLogOnNode(node: NodeId, id: number): Promise<Array<{ LogID: number; TxnID: string; TargetNodeID: string; OperationType: string; DataPayload: unknown; Status: string; Timestamp: unknown }>> {
  const conn = await connect(node);
  try {
    return (await sql(
      conn,
      `SELECT LogID, TxnID, TargetNodeID, OperationType, DataPayload, Status, Timestamp FROM Recovery_Log
       WHERE CAST(JSON_UNQUOTE(JSON_EXTRACT(DataPayload, '$.trip_id')) AS UNSIGNED)=?`,
      [id],
    )) as any;
  } finally {
    await release(conn);
  }
}

async function readRecoveryApplied(node: NodeId, entries: Array<{ LogID: number; TxnID: string }>, sourceNode: NodeId) {
  if (!entries.length) return [];
  const conn = await connect(node);
  try {
    const placeholders = entries.map(() => '(?, ?, ?)').join(', ');
    const params = entries.flatMap((e) => [sourceNode, e.LogID, e.TxnID]);
    return await sql(
      conn,
      `SELECT SourceNodeID, LogID, TxnID FROM Recovery_Applied WHERE (SourceNodeID, LogID, TxnID) IN (${placeholders})`,
      params,
    );
  } finally {
    await release(conn);
  }
}

async function readSingleCopy(node: NodeId, id: number) {
  const conn = await connect(node);
  try {
    return await sql(conn, 'SELECT * FROM trips WHERE trip_id=?', [id]);
  } finally {
    await release(conn);
  }
}

async function reconcileFixture(f: Fixture, targetAmount: number) {
  for (const node of f.nodes) {
    const conn = await connect(node);
    try {
      await sql(conn, 'UPDATE trips SET total_amount=? WHERE trip_id=? AND pickup_borough=?', [
        targetAmount, f.id, f.marker,
      ]);
    } finally {
      await release(conn);
    }
  }
}

describe.skipIf(!runRecoveryConcurrency)('Supplementary recovery-concurrency experiments (R5-R8)', () => {
  beforeAll(async () => {
    try {
      await preflight(true, true);
      for (const node of [1, 2, 3] as const) {
        const { stdout } = await runSsh(node, 'systemctl is-active mysql');
        assert.equal(stdout.trim(), 'active', `Node ${node} MySQL must start active`);
      }
    } catch (error: any) {
      emit({
        event: 'blocked',
        suite: 'recovery-concurrency',
        verdict: 'Inconclusive',
        code: error?.code ?? error?.name ?? 'BLOCKED',
        reason: error?.message ?? 'Authorized SSH service control or Test Lab preflight unavailable',
      });
      throw error;
    }
  }, 90000);

  afterAll(closeAllPools);

  // R5: Concurrent writes during central database (Node 1) failure
  for (const fragment of [2, 3] as const) {
    for (const mode of ['same', 'different'] as const) {
      for (let run = 1; run <= repetitions; run++) {
        it(`R5-${mode} run ${run}: Node 1 outage, owning Node ${fragment}`, async () => {
          await caseRecord({
            suite: 'recovery-concurrency',
            caseId: `R5-${mode}`,
            run,
            fragment,
            requestedIsolation: isolation,
            outageType: 'mysql_service_only',
            downNode: 1,
          }, async (record) => {
            const f = await fixture(fragment);
            record.fixture = f;
            let lock: PoolConnection | undefined;
            let node1Stopped = false;
            try {
              record.initialCopies = await consistent(f);
              record.healthAfterStop = await setMysqlState(1, 'stop', fragment);
              node1Stopped = true;

              lock = await gate(fragment, f.id);
              const p1 = write(2, f.id, isolation, { total_amount: 41 });
              const p2 = write(3, f.id, isolation, mode === 'same' ? { total_amount: 52 } : { trip_distance: 7 });
              record.lockWait = await waitEvidence(fragment, f.id, 2);
              await release(lock);
              lock = undefined;

              const results = await Promise.all([p1, p2]);
              record.requests = results;
              for (const [idx, res] of results.entries()) {
                assert.equal(res.status, 200, `R5 write ${idx + 1} failed`);
                assert.equal(res.body.meta.coordinatorNode, idx === 0 ? 2 : 3);
                assert.deepEqual(res.body.meta.replicatedNodes, [fragment]);
                assert.deepEqual(res.body.meta.pendingRecoveryNodes, [1]);
              }
              assert.notEqual(results[0]!.body.meta.txId, results[1]!.body.meta.txId);

              record.survivingCopyDuringOutage = await readSingleCopy(fragment, f.id);
              const fragLogs = await readRecoveryLogOnNode(fragment, f.id);
              record.pendingRecovery = [{ node: fragment, rows: fragLogs }];
              assert.equal(fragLogs.filter((r: any) => r.TargetNodeID === 'node1' && r.Status === 'COMMITTED_LOCAL_PENDING_RECOVERY').length, 2);

              record.healthAfterRestore = await setMysqlState(1, 'start', fragment);
              node1Stopped = false;

              const replay = await http(fragment, '/api/recovery/sync', 'POST', { sourceNode: fragment, targetNode: 1 });
              record.replayReceipt = replay;
              assert.equal(replay.status, 200);
              assert.equal(replay.body.success, true);
              assert.ok(replay.body.syncedCount >= 2);

              record.finalRecovery = await recovery(f);
              record.recoveryApplied = await readRecoveryApplied(1, fragLogs, fragment);
              record.finalCopies = await consistent(f);
              const finalRow = record.finalCopies[0]!.rows[0]!;
              if (mode === 'same') {
                assert.ok([41, 52].includes(Number(finalRow.total_amount)));
              } else {
                assert.equal(Number(finalRow.total_amount), 41);
                assert.equal(Number(finalRow.trip_distance), 7);
              }
              record.inconclusive = !record.lockWait.observed;
            } finally {
              await release(lock);
              if (node1Stopped) await setMysqlState(1, 'start', fragment);
              await cleanup(f);
            }
          });
        }, 120000);
      }
    }
  }

  // R6: Concurrent writes during fragment database failure
  for (const fragment of [2, 3] as const) {
    const otherFrag: NodeId = fragment === 2 ? 3 : 2;
    for (const mode of ['same', 'different'] as const) {
      for (let run = 1; run <= repetitions; run++) {
        it(`R6-${mode} run ${run}: Node ${fragment} outage`, async () => {
          await caseRecord({
            suite: 'recovery-concurrency',
            caseId: `R6-${mode}`,
            run,
            fragment,
            requestedIsolation: isolation,
            outageType: 'mysql_service_only',
            downNode: fragment,
          }, async (record) => {
            const f = await fixture(fragment);
            record.fixture = f;
            let lock: PoolConnection | undefined;
            let fragStopped = false;
            try {
              record.initialCopies = await consistent(f);
              record.healthAfterStop = await setMysqlState(fragment, 'stop', 1);
              fragStopped = true;

              lock = await gate(1, f.id);
              const p1 = write(1, f.id, isolation, { total_amount: 41 });
              const p2 = write(otherFrag, f.id, isolation, mode === 'same' ? { total_amount: 52 } : { trip_distance: 7 });
              record.lockWait = await waitEvidence(1, f.id, 2);
              await release(lock);
              lock = undefined;

              const results = await Promise.all([p1, p2]);
              record.requests = results;
              assert.equal(results[0]!.status, 200);
              assert.equal(results[0]!.body.meta.coordinatorNode, 1);
              assert.equal(results[1]!.status, 200);
              assert.equal(results[1]!.body.meta.coordinatorNode, otherFrag);
              for (const res of results) {
                assert.deepEqual(res.body.meta.replicatedNodes, [1]);
                assert.deepEqual(res.body.meta.pendingRecoveryNodes, [fragment]);
              }
              assert.notEqual(results[0]!.body.meta.txId, results[1]!.body.meta.txId);

              record.survivingCopyDuringOutage = await readSingleCopy(1, f.id);
              const centralLogs = await readRecoveryLogOnNode(1, f.id);
              record.pendingRecovery = [{ node: 1, rows: centralLogs }];
              assert.equal(
                centralLogs.filter((r: any) => r.TargetNodeID === `node${fragment}` && r.Status === 'COMMITTED_LOCAL_PENDING_RECOVERY').length,
                2,
              );

              record.healthAfterRestore = await setMysqlState(fragment, 'start', 1);
              fragStopped = false;

              const replay = await http(1, '/api/recovery/sync', 'POST', { sourceNode: 1, targetNode: fragment });
              record.replayReceipt = replay;
              assert.equal(replay.status, 200);
              assert.equal(replay.body.success, true);
              assert.ok(replay.body.syncedCount >= 2);

              record.finalRecovery = await recovery(f);
              record.recoveryApplied = await readRecoveryApplied(fragment, centralLogs, 1);
              record.finalCopies = await consistent(f);
              const finalRow = record.finalCopies[0]!.rows[0]!;
              if (mode === 'same') {
                assert.ok([41, 52].includes(Number(finalRow.total_amount)));
              } else {
                assert.equal(Number(finalRow.total_amount), 41);
                assert.equal(Number(finalRow.trip_distance), 7);
              }
              record.inconclusive = !record.lockWait.observed;
            } finally {
              await release(lock);
              if (fragStopped) await setMysqlState(fragment, 'start', 1);
              await cleanup(f);
            }
          });
        }, 120000);
      }
    }
  }

  // R7: Stale replay and conflicting updates
  for (const fragment of [2, 3] as const) {
    for (let run = 1; run <= repetitions; run++) {
      it(`R7 run ${run}: Stale replay Node ${fragment} -> Node 1`, async () => {
        await caseRecord({
          suite: 'recovery-concurrency',
          caseId: 'R7',
          run,
          fragment,
          requestedIsolation: isolation,
          outageType: 'mysql_service_only',
          downNode: 1,
        }, async (record) => {
          const f = await fixture(fragment);
          record.fixture = f;
          let node1Stopped = false;
          try {
            const initWrite = await write(1, f.id, isolation, { total_amount: 100 });
            assertWrite(initWrite, 1, fragment, isolation);
            record.initialCopies = await consistent(f);
            assert.equal(Number(record.initialCopies[0]!.rows[0]!.total_amount), 100);

            record.healthAfterStop = await setMysqlState(1, 'stop', fragment);
            node1Stopped = true;

            const outageWrite = await write(fragment, f.id, isolation, { total_amount: 200 });
            record.outageWrite = outageWrite;
            assert.equal(outageWrite.status, 200);
            assert.deepEqual(outageWrite.body.meta.replicatedNodes, [fragment]);
            assert.deepEqual(outageWrite.body.meta.pendingRecoveryNodes, [1]);

            record.fragmentCopyAfterOutageWrite = await readSingleCopy(fragment, f.id);
            assert.equal(Number(record.fragmentCopyAfterOutageWrite[0]!.total_amount), 200);

            const fragLogs = await readRecoveryLogOnNode(fragment, f.id);
            record.pendingRecovery = [{ node: fragment, rows: fragLogs }];
            assert.equal(fragLogs.filter((r: any) => r.TargetNodeID === 'node1' && r.Status === 'COMMITTED_LOCAL_PENDING_RECOVERY').length, 1);

            record.healthAfterRestore = await setMysqlState(1, 'start', fragment);
            node1Stopped = false;

            record.copiesBeforeNewWrite = await copies(f);
            assert.equal(Number(record.copiesBeforeNewWrite[0]!.rows[0]!.total_amount), 100);
            assert.equal(Number(record.copiesBeforeNewWrite[1]!.rows[0]!.total_amount), 200);

            const newerWrite = await write(1, f.id, isolation, { total_amount: 300 });
            record.newerWrite = newerWrite;
            assertWrite(newerWrite, 1, fragment, isolation);
            record.copiesBeforeStaleReplay = await consistent(f);
            assert.equal(Number(record.copiesBeforeStaleReplay[0]!.rows[0]!.total_amount), 300);

            const replay = await http(fragment, '/api/recovery/sync', 'POST', { sourceNode: fragment, targetNode: 1 });
            record.replayReceipt = replay;
            record.finalRecovery = await recovery(f);
            record.recoveryApplied = await readRecoveryApplied(1, fragLogs, fragment);
            record.copiesAfterStaleReplay = await copies(f);

            const node1Amount = Number(record.copiesAfterStaleReplay[0]!.rows[0]!.total_amount);
            const fragAmount = Number(record.copiesAfterStaleReplay[1]!.rows[0]!.total_amount);
            if (node1Amount === 200 && fragAmount === 300) {
              record.staleReplayOutcome = 'stale_overwrite_inconsistent';
            } else if (node1Amount === 300 && fragAmount === 300) {
              record.staleReplayOutcome = 'preserved_300_consistent';
            } else if (replay.status !== 200) {
              record.staleReplayOutcome = 'replay_rejected';
            } else {
              record.staleReplayOutcome = `other_node1_${node1Amount}_frag_${fragAmount}`;
            }

            // Explicitly reconcile both physical copies if divergent before cleanup.
            if (node1Amount !== fragAmount) {
              await reconcileFixture(f, 300);
            }
            record.reconciledCopies = await consistent(f);
          } finally {
            if (node1Stopped) await setMysqlState(1, 'start', fragment);
            await cleanup(f);
          }
        });
      }, 120000);
    }
  }

  // R8 (optional): Concurrent recovery replay and normal write on the same record
  it('R8 run 1: Concurrent recovery replay and normal write on Node 1–2', async () => {
    await caseRecord({
      suite: 'recovery-concurrency',
      caseId: 'R8',
      run: 1,
      fragment: 2,
      requestedIsolation: isolation,
      outageType: 'mysql_service_only',
      downNode: 1,
    }, async (record) => {
      const f = await fixture(2);
      record.fixture = f;
      let lock: PoolConnection | undefined;
      let node1Stopped = false;
      try {
        record.initialCopies = await consistent(f);
        record.healthAfterStop = await setMysqlState(1, 'stop', 2);
        node1Stopped = true;

        const outageWrite = await write(2, f.id, isolation, { total_amount: 200 });
        record.outageWrite = outageWrite;
        assert.equal(outageWrite.status, 200);
        const fragLogs = await readRecoveryLogOnNode(2, f.id);
        record.pendingRecovery = [{ node: 2, rows: fragLogs }];

        record.healthAfterRestore = await setMysqlState(1, 'start', 2);
        node1Stopped = false;

        lock = await gate(1, f.id);
        const replayPromise = http(2, '/api/recovery/sync', 'POST', { sourceNode: 2, targetNode: 1 });
        const writePromise = write(1, f.id, isolation, { total_amount: 300 });
        record.lockWait = await waitEvidence(1, f.id, 1);
        await release(lock);
        lock = undefined;

        const [replayRes, writeRes] = await Promise.all([replayPromise, writePromise]);
        record.replayReceipt = replayRes;
        record.competingWrite = writeRes;
        record.finalRecovery = await recovery(f);
        record.recoveryApplied = await readRecoveryApplied(1, fragLogs, 2);
        record.copiesAfterConcurrentReplay = await copies(f);

        const n1 = Number(record.copiesAfterConcurrentReplay[0]!.rows[0]!.total_amount);
        const n2 = Number(record.copiesAfterConcurrentReplay[1]!.rows[0]!.total_amount);
        record.concurrentReplayOutcome = n1 === n2 ? `consistent_${n1}` : `inconsistent_node1_${n1}_node2_${n2}`;

        if (n1 !== n2) {
          await reconcileFixture(f, n2);
        }
        record.reconciledCopies = await consistent(f);
      } finally {
        await release(lock);
        if (node1Stopped) await setMysqlState(1, 'start', 2);
        await cleanup(f);
      }
    });
  }, 120000);
});
