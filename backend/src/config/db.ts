import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from './logger.js';

let connected = false;

export async function connectDatabase(): Promise<boolean> {
  if (!env.hasMongoUri) {
    if (env.DEMO_MODE) {
      logger.warn('MONGODB_URI not configured; running in explicit DEMO_MODE with in-memory fixtures.');
      return false;
    }
    logger.warn('MONGODB_URI not configured and DEMO_MODE is false; API database routes will return 503.');
    return false;
  }

  mongoose.set('strictQuery', true);

  mongoose.connection.on('connected', () => {
    connected = true;
    logger.info('MongoDB connected');
  });

  mongoose.connection.on('disconnected', () => {
    connected = false;
    logger.warn('MongoDB disconnected');
  });

  mongoose.connection.on('error', (err) => {
    logger.error('MongoDB connection error', { error: err });
  });

  await mongoose.connect(env.MONGODB_URI, {
    maxPoolSize: 20,
    serverSelectionTimeoutMS: 8000,
    socketTimeoutMS: 45000,
  });

  connected = true;
  return true;
}

export function isDatabaseConnected(): boolean {
  return connected && mongoose.connection.readyState === 1;
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    connected = false;
  }
}
