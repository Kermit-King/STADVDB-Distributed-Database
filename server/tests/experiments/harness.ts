import './config.js';
import { createHash, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import type { IsolationLevel, NodeId } from '../../src/config/env.js';
import { pools } from '../../src/db/pools.js';
import type { HttpEvidence } from './evidence.js';
import { EvidenceUnavailable } from './evidence.js';

export const levels: IsolationLevel[] = ['READ UNCOMMITTED', 'READ COMMITTED', 'REPEATABLE READ', 'SERIALIZABLE'];
export const enabled = process.env.RUN_EXPERIMENTS === '1';
export const repetitions = positive('EXPERIMENT_REPETITIONS', 3);
export const root = resolve(import.meta.dirname, '../../..');
const stamp = new Date().toISOString().replaceAll(':', '-');
export const evidenceFile = resolve(root, 'logs/experimental', `${stamp}-${randomUUID().slice(0, 8)}.jsonl`);
const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const dirty = Boolean(execFileSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' }).trim());
export const endpoints = Object.fromEntries(([1, 2, 3] as const).map(n =>
  [n, (process.env[`COORDINATOR_${n}_URL`] ?? `http://ccscloud2.dlsu.edu.ph:${10213 + n}`).replace(/\/$/, '')])) as Record<NodeId, string>;

export function positive(name: string, fallback: number) {
  const n = Number(process.env[name] ?? fallback);
  assert.ok(Number.isSafeInteger(n) && n > 0, `${name} must be a positive integer`);
  return n;
}
export const delay = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
export function errorCode(error: any) { return { name: error?.name ?? 'Error', code: error?.code ?? error?.cause?.code ?? null, errno: error?.errno ?? null }; }
export function emit(event: Record<string, unknown>) {
  mkdirSync(resolve(root, 'logs/experimental'), { recursive: true });
  appendFileSync(evidenceFile, JSON.stringify({ timestamp: new Date().toISOString(), commit, workingTreeDirty: dirty, ...event }) + '\n');
}
export async function sql(conn: PoolConnection, query: string, values: any[] = []) {
  const [rows] = await conn.query<RowDataPacket[]>({ sql: query, timeout: 8000 }, values);
  return rows;
}
export async function connect(node: NodeId) {
  const conn = await pools[node].getConnection();
  await sql(conn, 'SET SESSION innodb_lock_wait_timeout = 3');
  return conn;
}
export async function session(conn: PoolConnection, isolation: IsolationLevel) {
  await sql(conn, `SET SESSION TRANSACTION ISOLATION LEVEL ${isolation}`);
  let rows;
  try { rows = await sql(conn, 'SELECT @@session.transaction_isolation AS isolation, CONNECTION_ID() AS connectionId'); }
  catch (error: any) {
    if (error.errno !== 1193) throw error;
    rows = await sql(conn, 'SELECT @@session.tx_isolation AS isolation, CONNECTION_ID() AS connectionId');
  }
  assert.equal(String(rows[0]!.isolation).replaceAll('-', ' '), isolation);
  return rows[0]!;
}
export async function release(conn?: PoolConnection) {
  if (!conn) return;
  try { await sql(conn, 'ROLLBACK'); conn.release(); } catch { conn.destroy(); }
}
export async function http(coordinator: NodeId, path: string, method = 'GET', body?: object): Promise<HttpEvidence> {
  const start = performance.now();
  try {
    const response = await fetch(endpoints[coordinator] + path, {
      method, signal: AbortSignal.timeout(20000),
      headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(method !== 'GET' ? {
        'x-test-lab-request': 'true', 'x-test-lab-key': process.env.TEST_LAB_KEY ?? '',
      } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const data = await response.json();
    return { status: response.status, body: data, start, end: performance.now(), coordinator, method, path, write: method !== 'GET' };
  } catch (error) {
    // Do not persist request headers, credentials, or MySQL connection options.
    return { status: 0, body: { transportError: errorCode(error) }, start, end: performance.now(), coordinator, method, path, write: method !== 'GET' };
  }
}
export function read(coordinator: NodeId, source: NodeId, id: number, isolation: IsolationLevel) {
  return http(coordinator, `/api/trips/${id}?${new URLSearchParams({ sourceNode: String(source), isolationLevel: isolation })}`);
}
export async function write(coordinator: NodeId, id: number, isolation: IsolationLevel, patch: object) {
  const result = await http(coordinator, `/api/trips/${id}`, 'PATCH', { ...patch, isolationLevel: isolation });
  if (result.status === 0) {
    const f = owned.get(id);
    if (f) f.ambiguousWrites = true;
  }
  return result;
}

export async function preflight(requireHttp: boolean, requireWrites = requireHttp) {
  const sources = ['distributed-concurrency.test.ts', 'isolation.test.ts', 'throughput.test.ts',
    'experiments/harness.ts', 'experiments/evidence.ts', 'experiments/config.ts'];
  emit({ event: 'source-manifest', deploymentCommit: 'not exposed by existing API; unverified',
    sources: sources.map(file => ({ file: `server/tests/${file}`, sha256: createHash('sha256')
      .update(readFileSync(resolve(root, 'server/tests', file))).digest('hex') })) });
  const dbs: Array<Record<string, any>> = [];
  for (const node of [1, 2, 3] as const) {
    let conn;
    try {
      conn = await connect(node);
      const identity = await sql(conn, 'SELECT @@server_uuid AS serverUuid, DATABASE() AS db, VERSION() AS version, CONNECTION_ID() AS connectionId');
      const table = await sql(conn, "SELECT ENGINE FROM information_schema.tables WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='trips'");
      assert.equal(table[0]?.ENGINE, 'InnoDB', 'experiments require InnoDB');
      dbs.push({ node, ...identity[0], session: await session(conn, 'READ COMMITTED') });
    } finally { await release(conn); }
  }
  assert.equal(new Set(dbs.map(d => d.serverUuid)).size, 3, 'configuration aliases physical MySQL servers');
  emit({ event: 'database-preflight', dbs });
  if (!requireHttp) return;
  for (const node of [1, 2, 3] as const) {
    const health = await http(node, '/health');
    emit({ event: 'coordinator-preflight', node, health });
    assert.equal(health.status, 200); assert.equal(health.body.nodeId, node);
    assert.ok(Object.values(health.body.nodes).every((n: any) => n.ok));
    if (requireWrites) {
      assert.ok(process.env.TEST_LAB_KEY, 'Set TEST_LAB_KEY locally to authorize protected fixture writes');
      const auth = await http(node, '/api/test-lab/verify', 'POST', {});
      assert.equal(auth.status, 200, 'Test Lab authorization unavailable');
      assert.equal(auth.body.authorized, true);
    }
  }
}

export type Fixture = { id: number; fragment: 2 | 3; marker: string; initial: any; nodes: NodeId[]; ambiguousWrites?: boolean };
const owned = new Map<number, Fixture>();
export function requireSettledWrites(f: Fixture) {
  if (f.ambiguousWrites) {
    emit({ event: 'cleanup-retained', id: f.id, marker: f.marker, verdict: 'Inconclusive', reason: 'HTTP write completion ambiguous; server may still be executing; no reset or cleanup attempted' });
    throw new EvidenceUnavailable('Ambiguous server write completion; fixture retained');
  }
}
export async function copies(f: Fixture) {
  return Promise.all(f.nodes.map(async node => {
    const conn = await connect(node);
    try { return { node, rows: await sql(conn, 'SELECT * FROM trips WHERE trip_id=?', [f.id]) }; }
    finally { await release(conn); }
  }));
}
export async function consistent(f: Fixture) {
  const rows = await copies(f);
  assert.equal(rows[0]!.rows.length, 1); assert.equal(rows[1]!.rows.length, 1);
  assert.deepEqual(rows[0]!.rows, rows[1]!.rows, 'physical replica mismatch');
  return rows;
}
export async function recovery(f: Fixture) {
  const result = [];
  for (const node of [1, 2, 3] as const) {
    const conn = await connect(node);
    try {
      const rows = await sql(conn, `SELECT LogID, TxnID, TargetNodeID, Status FROM Recovery_Log
        WHERE CAST(JSON_UNQUOTE(JSON_EXTRACT(DataPayload, '$.trip_id')) AS UNSIGNED)=?`, [f.id]);
      result.push({ node, rows });
    } finally { await release(conn); }
  }
  return result;
}
export async function fixture(fragment: 2 | 3): Promise<Fixture> {
  const marker = `exp-${randomUUID()}`;
  const f: Fixture = { id: 0, fragment, marker, initial: null, nodes: [1, fragment] };
  const central = await connect(1);
  try {
    await sql(central, 'START TRANSACTION');
    const insert: any = await sql(central, `INSERT INTO trips
      (pickup_date,pickup_borough,payment_method,total_amount,trip_distance) VALUES (?,?,?,?,?)`,
    [fragment === 2 ? '2026-06-10' : '2026-06-20', marker, 'Cash', 10, 2]);
    f.id = Number(insert.insertId);
    const [row] = await sql(central, 'SELECT * FROM trips WHERE trip_id=?', [f.id]);
    f.initial = row;
    // Collision checks precede the first committed fixture row.
    for (const node of [2, 3] as const) {
      const conn = await connect(node);
      try { assert.equal((await sql(conn, 'SELECT trip_id FROM trips WHERE trip_id=?', [f.id])).length, 0, 'fragment ID collision'); }
      finally { await release(conn); }
    }
    await sql(central, 'COMMIT');
    emit({ event: 'fixture-owned', id: f.id, marker, fragment, initial: row });
    const replica = await connect(fragment);
    try { await sql(replica, `INSERT INTO trips
      (trip_id,pickup_date,pickup_borough,payment_method,total_amount,trip_distance) VALUES (?,?,?,?,?,?)`,
    [f.id, row!.pickup_date, marker, 'Cash', 10, 2]); } finally { await release(replica); }
    await consistent(f);
    owned.set(f.id, f);
    return f;
  } catch (error) {
    try { await sql(central, 'ROLLBACK'); }
    finally {
      // Setup may have committed Node 1; only delete this run's marker.
      if (f.id) await cleanup(f);
    }
    throw error;
  } finally { await release(central); }
}
export async function cleanup(f: Fixture) {
  requireSettledWrites(f);
  const entries = await recovery(f);
  if (entries.some(n => n.rows.some(r => r.Status !== 'SYNCED'))) {
    emit({ event: 'cleanup-retained', id: f.id, marker: f.marker, recovery: entries, verdict: 'Inconclusive', reason: 'pending recovery could resurrect deleted fixture; manual reconciliation required' });
    throw new Error('Pending fixture recovery; retained fixture for reconciliation');
  }
  for (const node of f.nodes) {
    const conn = await connect(node);
    try { await sql(conn, 'DELETE FROM trips WHERE trip_id=? AND pickup_borough=?', [f.id, f.marker]); }
    finally { await release(conn); }
  }
  const after = await copies(f);
  assert.ok(after.every(n => n.rows.length === 0), 'fixture cleanup incomplete');
  emit({ event: 'cleanup', id: f.id, after });
  owned.delete(f.id);
}

// MySQL 8 InnoDB transaction rows show effective isolation and actual row-lock waits.
// Requires PROCESS privilege to see transactions belonging to deployed coordinators.
export async function waitEvidence(node: NodeId, id: number, minimum: number, timeoutMs = 1800, connectionIds?: number[]) {
  const conn = await connect(node);
  const start = performance.now();
  let rows: RowDataPacket[] = [];
  let source = 'performance_schema.data_lock_waits';
  let primaryError: ReturnType<typeof errorCode> | null = null;
  try {
    while (performance.now() - start < timeoutMs) {
      try { rows = await sql(conn, `SELECT DISTINCT t.trx_id, t.trx_state, t.trx_started, t.trx_wait_started,
        t.trx_mysql_thread_id, t.trx_query, t.trx_isolation_level, t.trx_rows_locked,
        l.LOCK_DATA AS requestedKey, l.OBJECT_NAME AS requestedTable,
        w.BLOCKING_ENGINE_TRANSACTION_ID AS blockingTransactionId
        FROM performance_schema.data_lock_waits w
        JOIN performance_schema.data_locks l ON l.ENGINE_LOCK_ID=w.REQUESTING_ENGINE_LOCK_ID AND l.ENGINE=w.ENGINE
        JOIN information_schema.innodb_trx t ON t.trx_id=w.REQUESTING_ENGINE_TRANSACTION_ID
        WHERE l.OBJECT_SCHEMA=DATABASE() AND l.OBJECT_NAME='trips'
          AND l.INDEX_NAME='PRIMARY' AND l.LOCK_DATA=?`, [String(id)]); }
      catch (error) {
        primaryError = errorCode(error);
        source = 'information_schema.innodb_trx';
        rows = await sql(conn, `SELECT trx_id, trx_state, trx_started, trx_wait_started,
          trx_mysql_thread_id, trx_query, trx_isolation_level, trx_rows_locked
          FROM information_schema.innodb_trx WHERE trx_state='LOCK WAIT'`);
        rows = rows.filter(r => connectionIds ? connectionIds.includes(Number(r.trx_mysql_thread_id))
          : new RegExp(`\\b${id}\\b`).test(String(r.trx_query)) && /trips/i.test(String(r.trx_query)));
      }
      if (rows.length >= minimum) return { observed: true, node, rows, source, primaryError, elapsedMs: performance.now() - start };
      await delay(35);
    }
    return { observed: false, node, rows, source, primaryError, reason: 'required fixture lock waits not observed', elapsedMs: performance.now() - start };
  } catch (error) { return { observed: false, node, rows, source, primaryError, error: errorCode(error), reason: 'InnoDB wait evidence unavailable' }; }
  finally { await release(conn); }
}
export async function gate(node: NodeId, id: number) {
  const conn = await connect(node);
  try {
    await sql(conn, 'START TRANSACTION');
    await sql(conn, 'SELECT trip_id FROM trips WHERE trip_id=? FOR UPDATE', [id]);
    return conn;
  } catch (error) { await release(conn); throw error; }
}

export async function caseRecord(context: Record<string, unknown>, fn: (record: any) => Promise<void>) {
  const record: any = { ...context, effectiveApplicationIsolation: null, deadlocks: null, retries: null, verdict: 'Inconclusive' };
  const start = performance.now();
  try { await fn(record); record.verdict = record.inconclusive ? 'Inconclusive' : 'Pass'; }
  catch (error: any) {
    record.verdict = error?.code === 'ERR_ASSERTION' ? 'Fail' : 'Inconclusive';
    record.error = { ...errorCode(error), ...(error?.code === 'ERR_ASSERTION' ? { assertion: error.message } : {}) };
    throw error;
  } finally { emit({ event: 'case', ...record, elapsedMs: performance.now() - start }); }
}
