import type { Request, Response } from 'express';
import crypto from 'node:crypto';
import { User, RefreshToken, Bookmark } from '../models/index.js';
import {
  clearAuthCookies,
  generateRefreshToken,
  hashPassword,
  hashToken,
  REFRESH_COOKIE_NAME,
  setAuthCookies,
  signAccessToken,
} from '../services/auth.js';
import { serializeUser } from '../services/serializers.js';
import { recordAuditLog } from '../services/audit.js';
import {
  ConflictError,
  UnauthorizedError,
} from '../utils/errors.js';
import { asyncHandler, sendCreated, sendSuccess } from '../utils/response.js';
import { env } from '../config/env.js';

function ipHash(req: Request): string {
  const ip = req.ip || 'unknown';
  return crypto.createHash('sha256').update(ip).digest('hex').slice(0, 16);
}

async function issueSession(
  req: Request,
  res: Response,
  user: { _id: unknown; role: 'USER' | 'ADMIN' | 'OWNER'; displayName: string; tokenVersion?: number },
  familyId?: string
) {
  const accessToken = signAccessToken({
    sub: String(user._id),
    role: user.role,
    displayName: user.displayName,
    tv: user.tokenVersion ?? 1,
  });
  const refresh = generateRefreshToken();
  const famId = familyId ?? crypto.randomUUID();

  await RefreshToken.create({
    userId: user._id,
    tokenHash: refresh.hash,
    familyId: famId,
    expiresAt: refresh.expiresAt,
    userAgent: (req.header('user-agent') || '').slice(0, 256),
    ipHash: ipHash(req),
  });

  const csrfToken = setAuthCookies(res, accessToken, refresh.raw);
  return { csrfToken, refreshHash: refresh.hash };
}

export const register = asyncHandler(async (req: Request, res: Response) => {
  const { displayName, email, password } = req.body as {
    displayName: string;
    email: string;
    password: string;
  };
  const normalizedEmail = email.trim().toLowerCase();

  const existing = await User.findOne({ normalizedEmail }).lean();
  if (existing) {
    throw new ConflictError('An account with this email already exists.');
  }

  const passwordHash = await hashPassword(password);

  // Public registration can NEVER assign ADMIN or OWNER role
  const user = await User.create({
    email: email.trim(),
    normalizedEmail,
    passwordHash,
    displayName: displayName.trim(),
    role: 'USER',
    isActive: true,
    emailVerified: false,
  });

  const { csrfToken } = await issueSession(req, res, user);
  sendCreated(res, { user: serializeUser(user), csrfToken });
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body as { email: string; password: string };
  const normalizedEmail = email.trim().toLowerCase();

  const user = await User.findOne({ normalizedEmail }).select('+passwordHash');
  if (!user || !user.isActive) {
    throw new UnauthorizedError('Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  const { verifyPassword } = await import('../services/auth.js');
  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    throw new UnauthorizedError('Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const { csrfToken } = await issueSession(req, res, user);

  if (user.role === 'ADMIN' || user.role === 'OWNER') {
    await recordAuditLog({
      actorId: String(user._id),
      actorName: user.displayName,
      actorRole: user.role,
      action: 'ADMIN_LOGIN',
      entityType: 'user',
      entityId: String(user._id),
      summary: `Admin ${user.displayName} signed in`,
    });
  }

  sendSuccess(res, { user: serializeUser(user), csrfToken });
});

export const refresh = asyncHandler(async (req: Request, res: Response) => {
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
  if (!rawToken || typeof rawToken !== 'string') {
    clearAuthCookies(res);
    throw new UnauthorizedError('Session expired. Please sign in again.');
  }

  const tokenHash = hashToken(rawToken);
  const stored = await RefreshToken.findOne({ tokenHash });

  if (!stored) {
    clearAuthCookies(res);
    throw new UnauthorizedError('Invalid session. Please sign in again.');
  }

  // Reuse detection: if a revoked token is presented, revoke the entire token family
  if (stored.revokedAt) {
    await RefreshToken.updateMany(
      { familyId: stored.familyId, revokedAt: { $exists: false } },
      { $set: { revokedAt: new Date() } }
    );
    clearAuthCookies(res);
    throw new UnauthorizedError('Session invalidated for security. Please sign in again.');
  }

  if (stored.expiresAt.getTime() < Date.now()) {
    stored.revokedAt = new Date();
    await stored.save();
    clearAuthCookies(res);
    throw new UnauthorizedError('Session expired. Please sign in again.');
  }

  const user = await User.findById(stored.userId);
  if (!user || !user.isActive) {
    clearAuthCookies(res);
    throw new UnauthorizedError('Account is unavailable.');
  }

  const { csrfToken, refreshHash } = await issueSession(req, res, user, stored.familyId);

  stored.revokedAt = new Date();
  stored.replacedByHash = refreshHash;
  await stored.save();

  sendSuccess(res, { user: serializeUser(user), csrfToken });
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
  if (rawToken && typeof rawToken === 'string') {
    await RefreshToken.updateOne(
      { tokenHash: hashToken(rawToken), revokedAt: { $exists: false } },
      { $set: { revokedAt: new Date() } }
    );
  }
  clearAuthCookies(res);
  sendSuccess(res, { loggedOut: true });
});

export const logoutAll = asyncHandler(async (req: Request, res: Response) => {
  if (req.user) {
    await RefreshToken.updateMany(
      { userId: req.user.id, revokedAt: { $exists: false } },
      { $set: { revokedAt: new Date() } }
    );
  }
  clearAuthCookies(res);
  sendSuccess(res, { loggedOutAll: true });
});

export const me = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findById(req.user!.id);
  if (!user || !user.isActive) {
    clearAuthCookies(res);
    throw new UnauthorizedError('Account not found.');
  }
  sendSuccess(res, {
    user: serializeUser(user),
    emailAlertsAvailable: env.EMAIL_ENABLED,
  });
});

export const deleteMyAccount = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findById(req.user!.id);
  if (!user) {
    throw new UnauthorizedError('Account not found.');
  }
  if (user.role === 'ADMIN' || user.role === 'OWNER') {
    throw new ConflictError('Admin accounts must be managed by the site owner.');
  }

  await Bookmark.deleteMany({ userId: user._id });
  await RefreshToken.deleteMany({ userId: user._id });
  await User.deleteOne({ _id: user._id });
  clearAuthCookies(res);
  sendSuccess(res, { deleted: true });
});

export const forgotPassword = asyncHandler(async (_req: Request, res: Response) => {
  if (!env.EMAIL_ENABLED) {
    sendSuccess(
      res,
      {
        emailEnabled: false,
        message:
          'Automated password reset emails are not configured yet. Please contact the editorial team if you need access assistance.',
      },
      undefined,
      200
    );
    return;
  }
  sendSuccess(res, {
    emailEnabled: true,
    message: 'If an account matches that email, a reset link will be sent.',
  });
});

export const changePassword = asyncHandler(async (req: Request, res: Response) => {
  const { currentPassword, newPassword } = req.body as {
    currentPassword: string;
    newPassword: string;
  };

  if (currentPassword === newPassword) {
    throw new ConflictError('New password must be different from your current password.');
  }

  const user = await User.findById(req.user!.id).select('+passwordHash');
  if (!user || !user.isActive) {
    throw new UnauthorizedError('Account not found.');
  }

  const { verifyPassword } = await import('../services/auth.js');
  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) {
    throw new UnauthorizedError('Current password is incorrect.', 'INVALID_CURRENT_PASSWORD');
  }

  user.passwordHash = await hashPassword(newPassword);
  await user.save();

  // Revoke other refresh token sessions so old sessions cannot be reused
  const rawRefresh = req.cookies?.[REFRESH_COOKIE_NAME];
  const currentHash = typeof rawRefresh === 'string' && rawRefresh ? hashToken(rawRefresh) : null;
  await RefreshToken.updateMany(
    {
      userId: user._id,
      revokedAt: { $exists: false },
      ...(currentHash ? { tokenHash: { $ne: currentHash } } : {}),
    },
    { $set: { revokedAt: new Date() } }
  );

  if (user.role === 'ADMIN' || user.role === 'OWNER') {
    await recordAuditLog({
      req,
      action: 'ADMIN_PASSWORD_CHANGE',
      entityType: 'user',
      entityId: String(user._id),
      summary: `${user.displayName} changed their password`,
    });
  }

  sendSuccess(res, { changed: true, message: 'Password updated successfully.' });
});
