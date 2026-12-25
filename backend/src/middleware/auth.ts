import type { Request, Response, NextFunction } from 'express';
import {
  ACCESS_COOKIE_NAME,
  clearAuthCookies,
  verifyAccessToken,
  type UserRole,
} from '../services/auth.js';
import { User } from '../models/User.js';
import { hasPermission, type AdminPermission } from '../config/permissions.js';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';

export interface AuthUser {
  id: string;
  role: UserRole;
  displayName: string;
  permissions: AdminPermission[];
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

async function resolveLiveUser(token: string): Promise<AuthUser | null> {
  const payload = verifyAccessToken(token);
  const dbUser = await User.findById(payload.sub)
    .select('role displayName isActive tokenVersion permissions')
    .lean();

  if (!dbUser || !dbUser.isActive) {
    return null;
  }

  // Immediate session revocation check when tokenVersion is bumped (suspend, remove, revoke, permission change)
  const dbTv = dbUser.tokenVersion ?? 1;
  const tokenTv = payload.tv ?? 1;
  if (tokenTv !== dbTv) {
    return null;
  }

  return {
    id: String(dbUser._id),
    role: dbUser.role,
    displayName: dbUser.displayName,
    permissions: Array.isArray(dbUser.permissions) ? (dbUser.permissions as AdminPermission[]) : [],
  };
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const token = extractAccessToken(req);
  if (!token) {
    next();
    return;
  }
  try {
    const resolved = await resolveLiveUser(token);
    if (resolved) req.user = resolved;
  } catch {
    // Ignore invalid/expired token on optional public routes
  }
  next();
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const token = extractAccessToken(req);
  if (!token) {
    next(new UnauthorizedError('Please sign in to continue.'));
    return;
  }
  try {
    const resolved = await resolveLiveUser(token);
    if (!resolved) {
      clearAuthCookies(res);
      next(new UnauthorizedError('Your session has been revoked or your account is inactive.', 'SESSION_REVOKED'));
      return;
    }
    req.user = resolved;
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

/**
 * Enforces a granular permission for ADMIN users.
 * OWNER always passes; USER and suspended accounts are rejected with 403/401.
 */
export function requirePermission(permission: AdminPermission) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError('Please sign in to continue.'));
      return;
    }
    if (!hasPermission(req.user.role, req.user.permissions, permission)) {
      next(
        new ForbiddenError(
          `Permission "${permission}" is required to perform this action.`,
          'PERMISSION_DENIED'
        )
      );
      return;
    }
    next();
  };
}

export const requireAdmin = [requireAuth, requireRole('ADMIN', 'OWNER')];
export const requireOwner = [requireAuth, requireRole('OWNER')];
