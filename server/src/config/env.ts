import dotenv from 'dotenv';

dotenv.config();

export type NodeId = 1 | 2 | 3;
export type FragmentNodeId = 2 | 3;
export type IsolationLevel = 'READ UNCOMMITTED' | 'READ COMMITTED' | 'REPEATABLE READ' | 'SERIALIZABLE';

function requireString(name: string, fallback?: string): string {
  const value = process.env[name]?.trim() ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function parseIntEnv(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (Number.isNaN(parsed) || parsed <= 0) {
    throw new Error(`Invalid positive integer for ${name}: "${raw}"`);
  }
  return parsed;
}

function parseNodeId(): NodeId {
  const raw = process.env.NODE_ID?.trim() ?? '1';
  if (raw === '1') return 1;
  if (raw === '2') return 2;
  if (raw === '3') return 3;
  throw new Error(`Invalid NODE_ID "${raw}". Expected 1, 2, or 3.`);
}

function parseIsolationLevel(): IsolationLevel {
  const raw = (process.env.ISOLATION_LEVEL?.trim() ?? 'REPEATABLE READ').toUpperCase();
  if (raw === 'READ UNCOMMITTED' || raw === 'READ COMMITTED' || raw === 'REPEATABLE READ' || raw === 'SERIALIZABLE') {
    return raw;
  }
  throw new Error(
    `Invalid ISOLATION_LEVEL "${raw}". Expected READ UNCOMMITTED, READ COMMITTED, REPEATABLE READ, or SERIALIZABLE.`,
  );
}

export const env = {
  nodeId: parseNodeId(),
  port: parseIntEnv('PORT', 3001),
  host: requireString('HOST', '0.0.0.0'),
  nodeEnv: requireString('NODE_ENV', 'development'),
  logLevel: requireString('LOG_LEVEL', 'info'),
  corsOrigin: requireString('CORS_ORIGIN', '*'),

  isolationLevel: parseIsolationLevel(),
  lockWaitTimeoutSec: parseIntEnv('LOCK_WAIT_TIMEOUT_SEC', 5),
  maxTxRetries: parseIntEnv('MAX_TX_RETRIES', 3),

  testLabEnabled: process.env.TEST_LAB_ENABLED?.trim().toLowerCase() === 'true',
  testLabKey: process.env.TEST_LAB_KEY?.trim() ?? '',

  db: {
    database: requireString('DB_NAME', 'mco2_db'),
    user: requireString('DB_USER', 'root'),
    password: process.env.DB_PASSWORD ?? '',
    nodes: {
      1: {
        host: requireString('NODE1_HOST', '127.0.0.1'),
        port: parseIntEnv('NODE1_PORT', 3306),
      },
      2: {
        host: requireString('NODE2_HOST', '127.0.0.1'),
        port: parseIntEnv('NODE2_PORT', 3306),
      },
      3: {
        host: requireString('NODE3_HOST', '127.0.0.1'),
        port: parseIntEnv('NODE3_PORT', 3306),
      },
    },
  },
} as const;
