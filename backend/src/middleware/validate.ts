import type { Request, Response, NextFunction } from 'express';
import type { ZodSchema } from 'zod';
import { ValidationError } from '../utils/errors.js';

export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      next(
        new ValidationError('Please check the highlighted fields.', parsed.error.flatten().fieldErrors)
      );
      return;
    }
    req.body = parsed.data;
    next();
  };
}
