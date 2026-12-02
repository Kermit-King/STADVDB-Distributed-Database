import { env } from './config/env.js';
import { closeAllPools } from './db/pools.js';
import { buildApp } from './app.js';

async function start() {
  const app = await buildApp();

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, 'Shutting down server...');
    await app.close();
    await closeAllPools();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  try {
    await app.listen({ port: env.port, host: env.host });
    app.log.info(
      { nodeId: env.nodeId, port: env.port, isolationLevel: env.isolationLevel },
      'DDBMS node server listening',
    );
  } catch (err) {
    app.log.error(err, 'Failed to start server');
    await closeAllPools();
    process.exit(1);
  }
}

void start();
