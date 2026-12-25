import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { ACCESS_COOKIE_NAME, CSRF_COOKIE_NAME, REFRESH_COOKIE_NAME } from '../services/auth.js';
import { env } from '../config/env.js';
import { ForbiddenError } from '../utils/errors.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

// Public non-cookie-authenticated mutation routes that do not require CSRF double-submit
const CSRF_EXEMPT_PATHS = new Set([
  '/api/v1/auth/login',
  '/api/v1/auth/register',
  '/api/v1/reports',
  '/api/v1/analytics/events',
]);

function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return true; // Same-origin proxy or server-side requests may omit Origin
  const normalized = origin.trim().replace(/\/+$/, '');
  return env.FRONTEND_ORIGINS.includes(normalized) || normalized === env.PUBLIC_SITE_URL;
}

/**
 * Protects cookie-authenticated state-changing requests with:
 * 1. Origin/Referer check against allowlisted frontend origins.
 * 2. Double-submit CSRF cookie vs `X-CSRF-Token` header verification when auth cookies are present.
 */
export function csrfProtection(req: Request, _res: Response, next: NextFunction): void {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }

  const origin = req.header('origin');
  if (origin && !isOriginAllowed(origin)) {
    next(new ForbiddenError('Cross-origin request rejected.', 'CSRF_ORIGIN_INVALID'));
    return;
  }

  // Skip double-submit for public unauthenticated endpoints (still protected by Origin check above)
  if (CSRF_EXEMPT_PATHS.has(req.originalUrl.split('?')[0])) {
    next();
    return;
  }

  const hasAuthCookie = Boolean(req.cookies?.[ACCESS_COOKIE_NAME] || req.cookies?.[REFRESH_COOKIE_NAME]);
  if (!hasAuthCookie) {
    next();
    return;
  }

  const csrfCookie = req.cookies?.[CSRF_COOKIE_NAME];
  const csrfHeader = req.header('x-csrf-token');

  if (
    typeof csrfCookie !== 'string' ||
    typeof csrfHeader !== 'string' ||
    !csrfCookie ||
    !csrfHeader ||
    csrfCookie.length !== csrfHeader.length
  ) {
    next(new ForbiddenError('Missing or invalid CSRF token.', 'CSRF_TOKEN_INVALID'));
    return;
  }

  const valid = crypto.timingSafeEqual(Buffer.from(csrfCookie), Buffer.from(csrfHeader));
  if (!valid) {
    next(new ForbiddenError('Missing or invalid CSRF token.', 'CSRF_TOKEN_INVALID'));
    return;
  }

  next();
}
