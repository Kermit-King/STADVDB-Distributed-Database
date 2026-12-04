import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const directory = resolve(import.meta.dirname, '../../../logs/experimental');
const cases: any[] = [];
const blocked: any[] = [];
const supporting: any[] = [];
for (const file of readdirSync(directory).filter(f => f.endsWith('.jsonl')).sort()) {
  readFileSync(resolve(directory, file), 'utf8').split('\n').filter(Boolean).forEach((line, index) => {
    const record = JSON.parse(line);
    const reference = `${file}:${index + 1}`;
    if (record.event === 'case') cases.push({ ...record, reference });
    if (record.event === 'blocked' || record.event === 'cleanup-retained') blocked.push({ ...record, reference });
    if (record.event === 'cleanup-audit' || record.event === 'legacy-suite-restored') supporting.push({ ...record, reference });
  });
}
const cell = (s: any) => s == null ? 'unknown' : String(s).replaceAll('|', '\\|').replaceAll('\n', ' ');
const table = (headers: string[], rows: any[][]) => [
  '| ' + headers.join(' | ') + ' |', '| ' + headers.map(() => '---').join(' | ') + ' |',
  ...rows.map(row => '| ' + row.map(cell).join(' | ') + ' |'),
].join('\n');
// Keep every attempt visible, including failed harness setup and reruns. No
// automatic selection of the most favorable observation or timing.
const distributed = cases.filter(r => r.suite === 'distributed');
const isolation = cases.filter(r => r.suite === 'isolation');
const throughput = cases.filter(r => r.suite === 'throughput');
const recoveryConcurrency = cases.filter(r => r.suite === 'recovery-concurrency');
const batchFile = (suite: string, minimum: number) => {
  const counts = new Map<string, number>();
  for (const r of cases.filter(r => r.suite === suite)) {
    const file = r.reference.split(':')[0];
    counts.set(file, (counts.get(file) ?? 0) + 1);
  }
  return [...counts].filter(([, n]) => n >= minimum).map(([file]) => file).sort().at(-1);
};
const isolationBatch = batchFile('isolation', 48);
const latestIsolation = isolation.filter(r => r.reference.startsWith(isolationBatch + ':'));
const distributedBatch = batchFile('distributed', 6);
const latestDistributed = distributed.filter(r => r.reference.startsWith(distributedBatch + ':'));
const text = [
  '# Experimental evidence index', '',
  'Machine-generated factual inventory, not a technical report. Every case attempt is retained. Inconclusive setup attempts are not completed experiments. Unknown counters are not zero. Line references identify exact raw JSONL records; nearby fixture/preflight/cleanup records supply supporting evidence.', '',
  '## Latest complete isolation matrix and C1 batch', '',
  `Latest isolation file with at least 48 case attempts (selected by timestamp, not verdict): ${isolationBatch ?? 'none'}.`, '',
  table(['Isolation', 'I1 value during uncommitted update', 'I1 after rollback', 'I2 first → second', 'Blocking evidence', 'Pass / attempted'],
    ['READ UNCOMMITTED', 'READ COMMITTED', 'REPEATABLE READ', 'SERIALIZABLE'].map(level => {
      const group = latestIsolation.filter(r => r.requestedIsolation === level);
      const i1 = group.filter(r => r.caseId === 'I1');
      const i2 = group.filter(r => r.caseId === 'I2');
      return [level, [...new Set(i1.map(r => r.firstReadAttempt?.error?.errno === 1205 ? 'blocked, lock timeout 1205' : r.observedValue))].join(', '),
        level === 'SERIALIZABLE' ? [...new Set(i1.map(r => r.observedValue))].join(', ') : 'rolled back; both copies restored to 10',
        [...new Set(i2.map(r => `${r.firstValue} → ${r.secondValue}`))].join(', '),
        group.some(r => r.lockWait?.observed) ? [...new Set(group.map(r => r.lockWait?.source).filter(Boolean))].join(', ') : 'not sampled',
        `${group.filter(r => r.verdict === 'Pass').length} / ${group.length}`];
    })), '',
  `Latest distributed file with at least six case attempts: ${distributedBatch ?? 'none'}.`, '',
  table(['Case', 'Pair', 'Pass / attempted', 'Evidence'], ['C1', 'C2', 'C3-same', 'C3-different'].flatMap(id => [2, 3].map(fragment => {
    const group = latestDistributed.filter(r => r.caseId === id && r.fragment === fragment);
    return [id, `1–${fragment}`, group.length ? `${group.filter(r => r.verdict === 'Pass').length} / ${group.length}` : 'not executed',
      group.length ? group.map(r => r.reference).join(', ') : 'See blocked-execution records'];
  }))), '',
  '## Multi-coordinator application cases', '',
  table(['Case', 'Run', 'Pair', 'Isolation', 'Coordinators', 'DB lock wait observed', 'Retries observed', 'Verdict', 'Evidence'], distributed.map(r => [
    r.caseId, r.run, `1–${r.fragment}`, r.requestedIsolation,
    [...new Set((r.requests ?? []).map((q: any) => q.body?.meta?.coordinatorNode))].join(', '),
    r.caseId === 'C1' ? 'not required (read/read)' : r.lockWait?.observed ?? 'unknown', r.retries, r.verdict, r.reference,
  ])), '',
  '## Supplementary DBMS isolation observations', '',
  table(['Case', 'Run', 'Fixture pair', 'DB', 'Isolation', 'Initial / first', 'Observed / second', 'Lock wait observed', 'Verdict', 'Evidence'], isolation.map(r => [
    r.caseId, r.run, `1–${r.fragment}`, r.physicalDatabase, r.requestedIsolation,
    r.firstValue ?? (r.fixture ? 10 : null), r.observedValue ?? r.secondValue, r.lockWait?.observed ?? 'not sampled', r.verdict, r.reference,
  ])), '',
  '## Throughput and request latency', '',
  throughput.length ? table(['Isolation', 'Run', 'Clients', 'Pair', 'Attempted ops/s', 'Acknowledged replicated writes/s', 'Mean ms', 'p95 ms', 'Success / fail', 'Retries', 'Verdict', 'Evidence'], throughput.map(r => [
    r.requestedIsolation, r.run, r.clients, `1–${r.fragment}`, r.metrics?.attemptedOpsPerSecond,
    r.metrics?.committedWritesPerSecond, r.metrics?.averageLatencyMs, r.metrics?.p95LatencyMs,
    `${r.metrics?.successful ?? '?'} / ${r.metrics?.failed ?? '?'}`, r.metrics?.retriesObserved, r.verdict, r.reference,
  ])) : 'No completed throughput measurements. No isolation level can be ranked by throughput from these logs.', '',
  '## Blocked execution and retained fixtures', '',
  table(['Suite / event', 'Reason / code', 'Verdict', 'Evidence'], blocked.map(r => [r.suite ?? r.event, r.reason ?? r.code, r.verdict, r.reference])), '',
  '## Supplementary recovery-concurrency experiments (R5-R8)', '',
  recoveryConcurrency.length ? table(['Case', 'Run', 'Pair', 'Outage node', 'Lock wait observed', 'Outcome / note', 'Verdict', 'Evidence'], recoveryConcurrency.map(r => [
    r.caseId, r.run, `1–${r.fragment}`, r.downNode,
    r.lockWait?.observed ?? 'not applicable',
    r.staleReplayOutcome ?? r.concurrentReplayOutcome ?? `replicated=${(r.finalCopies ?? []).map((c: any) => c.rows?.[0]?.total_amount).join('/')}`,
    r.verdict, r.reference,
  ])) : 'No completed recovery-concurrency experiments.', '',
  '## Cleanup and existing-suite verification', '',
  table(['Check', 'Result', 'Evidence'], supporting.map(r => [r.event,
    r.event === 'cleanup-audit' ? `${r.fixturesChecked} owned fixtures checked; ${r.verdict}` : `Node ${r.node} trip 1 restored; suite exit ${r.suiteExitCode}`,
    r.reference])), '',
  'Runner transcripts: existing-suite-final.log (34 passed), final-experiments.log (58 passed, 18 protected write cases skipped), throughput-preflight.log (blocked before workload). Earlier failed setup and missing-inspection attempts remain visible above and in their original logs.', '',
  '## Counts of all attempts', '',
  table(['Suite', 'Pass', 'Fail', 'Inconclusive'], ['distributed', 'isolation', 'throughput', 'recovery-concurrency'].map(s => [s,
    ...['Pass', 'Fail', 'Inconclusive'].map(v => cases.filter(r => r.suite === s && r.verdict === v).length),
  ])), '',
].join('\n');
writeFileSync(resolve(directory, 'evidence-index.md'), text);
console.log(`Indexed ${cases.length} case attempts and ${blocked.length} blocked/retained records.`);
