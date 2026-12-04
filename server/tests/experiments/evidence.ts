import assert from 'node:assert/strict';

export type HttpEvidence = {
  status: number; body: any; start: number; end: number; write?: boolean;
  coordinator?: number; sourceNode?: number; method?: string; path?: string;
};
export class EvidenceUnavailable extends Error { readonly code = 'EVIDENCE_UNAVAILABLE'; }
function requireResponse(r: Pick<HttpEvidence, 'status' | 'body'>) {
  if (r.status === 0 || r.status === 403 || r.status === 409 || r.status >= 500) {
    throw new EvidenceUnavailable(`HTTP ${r.status}: operation did not provide completed success evidence`);
  }
}

export function assertDirectRead(r: Pick<HttpEvidence, 'status' | 'body'>, coordinator: number, source: number, isolation: string) {
  requireResponse(r);
  assert.equal(r.status, 200);
  assert.equal(r.body.meta.coordinatorNode, coordinator, 'wrong actual coordinator');
  assert.deepEqual(r.body.meta.targetNodes, [source], 'fallback is not direct replica evidence');
  assert.equal(r.body.meta.isolationLevel, isolation);
  assert.ok(r.body.meta.txId, 'missing application transaction ID');
}

export function assertWrite(r: HttpEvidence, coordinator: number, fragment: number, isolation: string) {
  requireResponse(r);
  assert.equal(r.status, 200, 'write not acknowledged');
  assert.equal(r.body.meta.coordinatorNode, coordinator);
  assert.equal(r.body.meta.isolationLevel, isolation);
  assert.deepEqual([...r.body.meta.replicatedNodes].sort(), [1, fragment]);
  assert.deepEqual(r.body.meta.pendingRecoveryNodes, []);
  assert.ok(r.body.meta.txId);
}

export function classifyRead(read: { start: number; end: number }, write: { start: number; end: number }) {
  if (read.end <= write.start) return 'before write request';
  if (read.start >= write.end) return 'after write acknowledgement';
  return 'HTTP-overlap; DB phase unknown';
}

export function summarize(rows: HttpEvidence[], elapsedMs: number, fragment: number) {
  const successful = rows.filter(r => r.status === 200 && (!r.write ||
    (r.body.meta?.replicatedNodes?.includes(1) && r.body.meta?.replicatedNodes?.includes(fragment) &&
      r.body.meta?.pendingRecoveryNodes?.length === 0)));
  const latencies = rows.map(r => r.end - r.start).sort((a, b) => a - b);
  return {
    attempted: rows.length, successful: successful.length, failed: rows.length - successful.length,
    attemptedOpsPerSecond: rows.length * 1000 / elapsedMs,
    committedWritesPerSecond: successful.filter(r => r.write).length * 1000 / elapsedMs,
    averageLatencyMs: latencies.reduce((a, b) => a + b, 0) / (latencies.length || 1),
    p95LatencyMs: latencies[Math.max(0, Math.ceil(latencies.length * .95) - 1)] ?? null,
    retriesObserved: rows.filter(r => r.write).reduce((n, r) => n + Math.max(0, (r.body.meta?.attempts ?? 1) - 1), 0),
    failedRequestRetries: null, deadlocks: null,
  };
}
