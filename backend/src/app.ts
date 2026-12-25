import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { isDatabaseConnected } from './config/db.js';
import { requestIdMiddleware } from './middleware/requestId.js';
import { csrfProtection } from './middleware/csrf.js';
import { globalApiLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { apiV1Router } from './routes/index.js';
import { healthCheck } from './controllers/publicMetaController.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https://res.cloudinary.com'],
          frameAncestors: ["'self'"],
        },
      },
    })
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }
        const cleaned = origin.trim().replace(/\/+$/, '');
        if (env.FRONTEND_ORIGINS.includes(cleaned) || cleaned === env.PUBLIC_SITE_URL) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'X-CSRF-Token', 'X-Request-Id'],
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));
  app.use(cookieParser());
  app.use(requestIdMiddleware);

  // Root health probe (never exposes secrets)
  app.get('/health', healthCheck);

  app.use('/api/v1', globalApiLimiter);

  // Ensure DB is available for all non-health API routes
  app.use('/api/v1', (req, res, next) => {
    if (req.path === '/health') {
      next();
      return;
    }
    if (!isDatabaseConnected()) {
      res.status(503).json({
        ok: false,
        error: {
          code: 'DATABASE_UNAVAILABLE',
          message:
            'Database is not connected yet. Configure MONGODB_URI in backend/.env to enable live data.',
        },
        requestId: req.requestId,
      });
      return;
    }
    next();
  });

  app.use('/api/v1', csrfProtection);
  app.use('/api/v1', apiV1Router);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
