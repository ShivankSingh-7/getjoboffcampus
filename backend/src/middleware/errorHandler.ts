import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import mongoose from 'mongoose';
import multer from 'multer';
import { AppError } from '../utils/errors.js';
import { logger } from '../config/logger.js';

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    ok: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.path} not found.`,
    },
    requestId: req.requestId,
  });
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      ok: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
      requestId: req.requestId,
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(422).json({
      ok: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Validation failed.',
        details: err.flatten().fieldErrors,
      },
      requestId: req.requestId,
    });
    return;
  }

  if (err instanceof multer.MulterError) {
    const msg =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'File exceeds the maximum allowed upload size.'
        : 'File upload error.';
    res.status(400).json({
      ok: false,
      error: { code: 'UPLOAD_ERROR', message: msg },
      requestId: req.requestId,
    });
    return;
  }

  if (err instanceof mongoose.Error.CastError) {
    res.status(400).json({
      ok: false,
      error: { code: 'INVALID_ID', message: 'Invalid resource identifier.' },
      requestId: req.requestId,
    });
    return;
  }

  // MongoDB duplicate key
  if (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code: number }).code === 11000
  ) {
    res.status(409).json({
      ok: false,
      error: { code: 'DUPLICATE_RECORD', message: 'A record with these details already exists.' },
      requestId: req.requestId,
    });
    return;
  }

  logger.error('unhandled_error', {
    requestId: req.requestId,
    method: req.method,
    path: req.path,
    error: err,
  });

  res.status(500).json({
    ok: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Something went wrong. Please try again later.',
    },
    requestId: req.requestId,
  });
}
