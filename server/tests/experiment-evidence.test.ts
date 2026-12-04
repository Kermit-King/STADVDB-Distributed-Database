import { describe, expect, it } from 'vitest';
import { assertDirectRead, classifyRead, summarize } from './experiments/evidence.js';

describe('experimental evidence guards', () => {
  it('rejects fallback and wrong coordinator responses even when values match', () => {
    const response = { status: 200, body: { meta: { coordinatorNode: 2, targetNodes: [2, 1], isolationLevel: 'READ COMMITTED' } } };
    expect(() => assertDirectRead(response, 2, 2, 'READ COMMITTED')).toThrow();
    expect(() => assertDirectRead(response, 1, 1, 'READ COMMITTED')).toThrow();
  });
  it('does not label overlapping HTTP intervals as transaction overlap', () => {
    expect(classifyRead({ start: 10, end: 20 }, { start: 15, end: 30 })).toBe('HTTP-overlap; DB phase unknown');
    expect(classifyRead({ start: 1, end: 2 }, { start: 3, end: 4 })).toBe('before write request');
    expect(classifyRead({ start: 5, end: 6 }, { start: 3, end: 4 })).toBe('after write acknowledgement');
  });
  it('preserves unavailable HTTP evidence as Inconclusive rather than a consistency failure', () => {
    expect(() => assertDirectRead({ status: 0, body: {} }, 1, 1, 'READ COMMITTED'))
      .toThrowError(expect.objectContaining({ code: 'EVIDENCE_UNAVAILABLE' }));
  });
  it('counts only acknowledged fully replicated writes and uses total measured wall time', () => {
    const r = (status: number, meta: object, write = true) => ({ status, write, start: 0, end: 100, body: { meta } });
    const result = summarize([
      r(200, { replicatedNodes: [1, 2], pendingRecoveryNodes: [], attempts: 2 }),
      r(200, { replicatedNodes: [1], pendingRecoveryNodes: [2], attempts: 1 }),
      r(409, {}), r(200, {}, false),
    ], 2000, 2);
    expect(result.attemptedOpsPerSecond).toBe(2);
    expect(result.committedWritesPerSecond).toBe(0.5);
    expect(result.successful).toBe(2);
    expect(result.failed).toBe(2);
    expect(result.retriesObserved).toBe(1);
    expect(result.deadlocks).toBeNull();
  });
});
