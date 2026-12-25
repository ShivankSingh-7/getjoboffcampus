import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { startScheduler, stopScheduler } from './jobs/scheduler.js';

async function bootstrap() {
  const connected = await connectDatabase().catch((err) => {
    logger.error('Failed to connect to MongoDB on startup', { error: err });
    return false;
  });

  if (connected) {
    startScheduler();
  }

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info('Get Jobs Offcampus API running', {
      port: env.PORT,
      env: env.NODE_ENV,
      database: connected ? 'connected' : 'disconnected',
      storage: env.hasCloudinary ? 'cloudinary' : env.isProduction ? 'unconfigured' : 'local-demo',
    });
  });

  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}, shutting down gracefully...`);
    stopScheduler();
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

void bootstrap();
