import './config.js';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { resolve } from 'node:path';
import { closeAllPools } from '../../src/db/pools.js';
import { connect, emit, release, root, sql } from './harness.js';

// The unchanged legacy concurrency suite writes trip 1. Preserve its borough on
// each physical database and restore only that field after running the suite.
const snapshots: Array<{ node: 1 | 2 | 3; rows: any[] }> = [];
let exitCode = 1;
try {
  for (const node of [1, 2, 3] as const) {
    const c = await connect(node);
    try { snapshots.push({ node, rows: await sql(c, 'SELECT * FROM trips WHERE trip_id=1') }); }
    finally { await release(c); }
  }
  emit({ event: 'legacy-suite-snapshot', snapshots });
  const transcript = createWriteStream(resolve(root, 'logs/experimental/existing-suite-final.log'));
  const child = spawn(process.execPath, [resolve(root, 'server/node_modules/vitest/vitest.mjs'), 'run', '--root', resolve(root, 'server'), '--maxWorkers=1'], {
    cwd: root, env: { ...process.env, RUN_EXPERIMENTS: '0', RUN_THROUGHPUT: '0' }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', chunk => { transcript.write(chunk); process.stdout.write(chunk); });
  child.stderr.on('data', chunk => { transcript.write(chunk); process.stderr.write(chunk); });
  exitCode = await new Promise<number>((resolveCode, reject) => {
    child.once('error', reject); child.once('close', code => resolveCode(code ?? 1));
  });
  await new Promise<void>(done => transcript.end(done));
} finally {
  try {
    for (const snapshot of snapshots) {
      const c = await connect(snapshot.node);
      try {
        const current = await sql(c, 'SELECT * FROM trips WHERE trip_id=1');
        assert.equal(current.length, snapshot.rows.length);
        if (current[0] && current[0].pickup_borough !== snapshot.rows[0].pickup_borough) {
          assert.ok(['Queens', 'Brooklyn', 'Bronx'].includes(current[0].pickup_borough), 'unexpected concurrent mutation: refusing restoration');
          await sql(c, 'UPDATE trips SET pickup_borough=? WHERE trip_id=1 AND pickup_borough=?',
            [snapshot.rows[0].pickup_borough, current[0].pickup_borough]);
        }
        const restored = await sql(c, 'SELECT * FROM trips WHERE trip_id=1');
        assert.deepEqual(restored, snapshot.rows, 'legacy suite state restoration failed');
        emit({ event: 'legacy-suite-restored', node: snapshot.node, restored, suiteExitCode: exitCode });
      } finally { await release(c); }
    }
  } finally { await closeAllPools(); }
}
process.exitCode = exitCode;
