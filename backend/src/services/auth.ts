import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import type { Response } from 'express';
import { env } from '../config/env.js';

export const ACCESS_COOKIE_NAME = 'gjo_access';
export const REFRESH_COOKIE_NAME = 'gjo_refresh';
export const CSRF_COOKIE_NAME = 'gjo_csrf';

export type UserRole = 'USER' | 'ADMIN' | 'OWNER';

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
  displayName: string;
  tv?: number;
  type: 'access';
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 12);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export function signAccessToken(payload: Omit<AccessTokenPayload, 'type'>): string {
  return jwt.sign(
    { ...payload, type: 'access' },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
  );
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
  if (decoded.type !== 'access' || !decoded.sub || !decoded.role) {
    throw new Error('Invalid access token');
  }
  return decoded;
}

export function generateRefreshToken(): { raw: string; hash: string; expiresAt: Date } {
  const raw = crypto.randomBytes(48).toString('base64url');
  const hash = hashToken(raw);
  const expiresAt = new Date(Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000);
  return { raw, hash, expiresAt };
}

export function hashToken(raw: string): string {
  return crypto.createHmac('sha256', env.JWT_REFRESH_SECRET).update(raw).digest('hex');
}

export function generateCsrfToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

function baseCookieOptions() {
  return {
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    domain: env.COOKIE_DOMAIN,
    path: '/',
  } as const;
}

export function setAuthCookies(res: Response, accessToken: string, refreshToken: string): string {
  const csrfToken = generateCsrfToken();

  res.cookie(ACCESS_COOKIE_NAME, accessToken, {
    ...baseCookieOptions(),
    httpOnly: true,
    maxAge: 15 * 60 * 1000,
  });

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    ...baseCookieOptions(),
    httpOnly: true,
    maxAge: env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
    path: '/api/v1/auth',
  });

  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    ...baseCookieOptions(),
    httpOnly: false, // Readable by same-origin client for X-CSRF-Token header
    maxAge: env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
  });

  return csrfToken;
}

export function clearAuthCookies(res: Response): void {
  res.clearCookie(ACCESS_COOKIE_NAME, { ...baseCookieOptions(), httpOnly: true });
  res.clearCookie(REFRESH_COOKIE_NAME, { ...baseCookieOptions(), httpOnly: true, path: '/api/v1/auth' });
  res.clearCookie(CSRF_COOKIE_NAME, { ...baseCookieOptions(), httpOnly: false });
}
