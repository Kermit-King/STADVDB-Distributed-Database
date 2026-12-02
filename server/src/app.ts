import Fastify from 'fastify';
import cors from '@fastify/cors';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { env } from './config/env.js';
import { checkAllNodesHealth } from './db/pools.js';
import { tripsRoutes } from './routes/trips.js';
import { telemetryRoutes } from './routes/telemetry.js';
import { reportingRoutes } from './routes/reporting.js';

export async function buildApp() {
  const loggerConfig =
    env.nodeEnv === 'development'
      ? {
          level: env.logLevel,
          transport: {
            target: 'pino-pretty',
            options: { colorize: true, translateTime: 'SYS:standard' },
          },
        }
      : { level: env.logLevel };

  const app = Fastify({
    logger: loggerConfig,
  }).withTypeProvider<TypeBoxTypeProvider>();

  await app.register(cors, {
    origin: env.corsOrigin === '*' ? true : env.corsOrigin.split(','),
  });

  app.get('/health', async () => {
    const nodes = await checkAllNodesHealth();
    const allOk = Object.values(nodes).every((n) => n.ok);
    return {
      status: allOk ? 'ok' : 'degraded',
      nodeId: env.nodeId,
      isolationLevel: env.isolationLevel,
      nodes,
    };
  });

  await app.register(tripsRoutes, { prefix: '/api/trips' });
  await app.register(reportingRoutes, { prefix: '/api' });

  await app.register(telemetryRoutes, { prefix: '/api' });

  return app;
}
