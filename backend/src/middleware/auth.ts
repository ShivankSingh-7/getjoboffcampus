import type { Request, Response, NextFunction } from 'express';
import {
  ACCESS_COOKIE_NAME,
  verifyAccessToken,
  type UserRole,
} from '../services/auth.js';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';

export interface AuthUser {
  id: string;
  role: UserRole;
  displayName: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

function extractAccessToken(req: Request): string | null {
  const fromCookie = req.cookies?.[ACCESS_COOKIE_NAME];
  if (typeof fromCookie === 'string' && fromCookie.length > 0) {
    return fromCookie;
  }
  return null;
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractAccessToken(req);
  if (!token) {
    next();
    return;
  }
  try {
    const payload = verifyAccessToken(token);
    req.user = {
      id: payload.sub,
      role: payload.role,
      displayName: payload.displayName,
    };
  } catch {
    // Ignore invalid/expired token on optional public routes
  }
  next();
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractAccessToken(req);
  if (!token) {
    next(new UnauthorizedError('Please sign in to continue.'));
    return;
  }
  try {
    const payload = verifyAccessToken(token);
    req.user = {
      id: payload.sub,
      role: payload.role,
      displayName: payload.displayName,
    };
    next();
  } catch {
    next(new UnauthorizedError('Your session has expired. Please sign in again.', 'TOKEN_EXPIRED'));
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError('Please sign in to continue.'));
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(new ForbiddenError('You do not have permission to perform this action.'));
      return;
    }
    next();
  };
}

export const requireAdmin = [requireAuth, requireRole('ADMIN', 'OWNER')];
export const requireOwner = [requireAuth, requireRole('OWNER')];
