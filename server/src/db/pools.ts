import mysql, { type Pool, type PoolConnection } from 'mysql2/promise';
import { env, type FragmentNodeId, type NodeId } from '../config/env.js';

export const FRAGMENT_CUTOFF_DATE = '2026-06-15';

function createNodePool(nodeId: NodeId): Pool {
  const cfg = env.db.nodes[nodeId];
  return mysql.createPool({
    host: cfg.host,
    port: cfg.port,
    user: env.db.user,
    password: env.db.password,
    database: env.db.database,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0,
    dateStrings: true,
    allowPublicKeyRetrieval: true,
  });
}

export const pools: Record<NodeId, Pool> = {
  1: createNodePool(1),
  2: createNodePool(2),
  3: createNodePool(3),
};

/**
 * Maps a trip's pickup_date (YYYY-MM-DD) to its horizontal fragment node:
 * - Node 2: pickup_date <= '2026-06-15'
 * - Node 3: pickup_date >= '2026-06-16'
 */
export function getFragmentNodeForDate(pickupDate: string): FragmentNodeId {
  const datePart = pickupDate.slice(0, 10);
  return datePart <= FRAGMENT_CUTOFF_DATE ? 2 : 3;
}

export async function getNodeConnection(nodeId: NodeId): Promise<PoolConnection> {
  return pools[nodeId].getConnection();
}

export async function checkAllNodesHealth(): Promise<
  Record<NodeId, { ok: boolean; latencyMs: number; error?: string }>
> {
  const results = {} as Record<NodeId, { ok: boolean; latencyMs: number; error?: string }>;

  for (const nodeId of [1, 2, 3] as const) {
    const start = Date.now();
    try {
      await pools[nodeId].query('SELECT 1');
      results[nodeId] = { ok: true, latencyMs: Date.now() - start };
    } catch (err) {
      results[nodeId] = {
        ok: false,
        latencyMs: Date.now() - start,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  return results;
}

export async function closeAllPools(): Promise<void> {
  await Promise.all([pools[1].end(), pools[2].end(), pools[3].end()]);
}
