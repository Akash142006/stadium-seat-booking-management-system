import { createApp } from './app';
import { env } from './config/env';
import { closePool, query } from './database/pool';

async function startServer() {
  await query('SELECT 1');

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`[StadiumX API] Listening on http://localhost:${env.port}/api`);
  });

  const shutdown = async () => {
    console.log('[StadiumX API] Shutting down gracefully...');
    server.close(async () => {
      await closePool();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('[StadiumX API] Failed to start server:', err);
  process.exit(1);
});
