import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { logger } from '../config/logger.js';

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
    }
  }
}

export function requestIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const incoming = req.header('x-request-id');
  const id = incoming && /^[a-zA-Z0-9_-]{8,64}$/.test(incoming) ? incoming : crypto.randomUUID();
  req.requestId = id;
  res.setHeader('X-Request-Id', id);

  const startedAt = Date.now();
  res.on('finish', () => {
    if (req.path === '/health' || req.path === '/api/v1/health') return;
    logger.info('http_request', {
      requestId: id,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      durationMs: Date.now() - startedAt,
    });
  });

  next();
}
