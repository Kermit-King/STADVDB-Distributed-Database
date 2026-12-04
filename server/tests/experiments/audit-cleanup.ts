import './config.js';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { closeAllPools } from '../../src/db/pools.js';
import { connect, emit, release, root, sql } from './harness.js';

// Read-only audit of exact fixture ownership from preserved execution logs.
const fixtures = new Map<number, string>();
const directory = resolve(root, 'logs/experimental');
for (const file of readdirSync(directory).filter(f => f.endsWith('.jsonl'))) {
  for (const line of readFileSync(resolve(directory, file), 'utf8').split('\n').filter(Boolean)) {
    const record = JSON.parse(line);
    if (record.event === 'fixture-owned') fixtures.set(record.id, record.marker);
  }
}
try {
  const result = [];
  for (const node of [1, 2, 3] as const) {
    const c = await connect(node);
    try {
      const ids = [...fixtures.keys()];
      const rows = ids.length ? await sql(c, `SELECT trip_id, pickup_borough FROM trips WHERE trip_id IN (${ids.map(() => '?').join(',')})`, ids) : [];
      const ownedRows = rows.filter(r => fixtures.get(Number(r.trip_id)) === r.pickup_borough);
      result.push({ node, remainingOwnedRows: ownedRows });
    } finally { await release(c); }
  }
  emit({ event: 'cleanup-audit', fixturesChecked: fixtures.size, result, verdict: result.every(n => n.remainingOwnedRows.length === 0) ? 'Pass' : 'Fail' });
  assert.ok(result.every(n => n.remainingOwnedRows.length === 0), 'fixture rows remain; inspect cleanup-audit evidence');
  console.log(`Verified ${fixtures.size} recorded fixtures are absent on all three databases.`);
} finally { await closeAllPools(); }
