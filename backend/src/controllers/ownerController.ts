import type { Request, Response } from 'express';
import {
  AnalyticsEvent,
  Asset,
  AuditLog,
  Bookmark,
  Company,
  DEFAULT_LEGAL_PAGES,
  Job,
  LEGAL_PAGE_SLUGS,
  LegalPage,
  RefreshToken,
  Report,
  Resource,
  SiteSettings,
  User,
  type LegalPageSlug,
} from '../models/index.js';
import {
  DEFAULT_ADMIN_PERMISSIONS,
  PERMISSION_DEFINITIONS,
  sanitizePermissions,
  SENSITIVE_AUDIT_ACTIONS,
} from '../config/permissions.js';
import { hashPassword } from '../services/auth.js';
import { renderMarkdownToSafeHtml } from '../services/sanitize.js';
import { escapeRegex } from '../services/slug.js';
import { recordAuditLog } from '../services/audit.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../utils/errors.js';
import { asyncHandler, sendCreated, sendSuccess } from '../utils/response.js';

async function revokeAllUserSessions(userId: string) {
  await Promise.all([
    RefreshToken.updateMany(
      { userId, revokedAt: { $exists: false } },
      { $set: { revokedAt: new Date() } }
    ),
    User.updateOne({ _id: userId }, { $inc: { tokenVersion: 1 } }),
  ]);
}

async function countActiveOwners(): Promise<number> {
  return User.countDocuments({ role: 'OWNER', isActive: true });
}

// ---------- TEAM MANAGEMENT (OWNER ONLY) ----------

export const listTeamMembers = asyncHandler(async (_req: Request, res: Response) => {
  const members = await User.find({ role: { $in: ['OWNER', 'ADMIN'] } })
    .sort({ role: -1, createdAt: 1 })
    .lean();

  const ids = members.map((m) => m._id);

  const [jobPubCounts, resPubCounts, activeSessions] = await Promise.all([
    Job.aggregate([
      { $match: { createdBy: { $in: ids } } },
      { $group: { _id: '$createdBy', count: { $sum: 1 } } },
    ]),
    Resource.aggregate([
      { $match: { createdBy: { $in: ids } } },
      { $group: { _id: '$createdBy', count: { $sum: 1 } } },
    ]),
    RefreshToken.aggregate([
      {
        $match: {
          userId: { $in: ids },
          revokedAt: { $exists: false },
          expiresAt: { $gt: new Date() },
        },
      },
      { $group: { _id: '$userId', count: { $sum: 1 } } },
    ]),
  ]);

  const jobMap = new Map<string, number>(jobPubCounts.map((x) => [String(x._id), x.count]));
  const resMap = new Map<string, number>(resPubCounts.map((x) => [String(x._id), x.count]));
  const sessionMap = new Map<string, number>(activeSessions.map((x) => [String(x._id), x.count]));

  sendSuccess(res, {
    permissionDefinitions: PERMISSION_DEFINITIONS,
    members: members.map((m) => ({
      id: String(m._id),
      displayName: m.displayName,
      email: m.email,
      role: m.role,
      permissions:
        m.role === 'OWNER'
          ? PERMISSION_DEFINITIONS.map((p) => p.key)
          : Array.isArray(m.permissions)
            ? m.permissions
            : [],
      isActive: Boolean(m.isActive),
      suspendedAt: m.suspendedAt ?? null,
      suspendedReason: m.suspendedReason || '',
      lastLoginAt: m.lastLoginAt ?? null,
      createdAt: m.createdAt,
      activeSessions: sessionMap.get(String(m._id)) ?? 0,
      publishingActivity: {
        jobsCreated: jobMap.get(String(m._id)) ?? 0,
        resourcesCreated: resMap.get(String(m._id)) ?? 0,
      },
    })),
  });
});

export const createTeamAdmin = asyncHandler(async (req: Request, res: Response) => {
  const { displayName, email, password, permissions } = req.body as {
    displayName: string;
    email: string;
    password: string;
    permissions?: string[];
  };

  const normalizedEmail = email.trim().toLowerCase();
  const exists = await User.findOne({ normalizedEmail }).lean();
  if (exists) {
    throw new ConflictError('An account with this email already exists.');
  }

  const assignedPermissions =
    permissions !== undefined ? sanitizePermissions(permissions) : [...DEFAULT_ADMIN_PERMISSIONS];

  const created = await User.create({
    email: email.trim(),
    normalizedEmail,
    passwordHash: await hashPassword(password),
    displayName: displayName.trim(),
    role: 'ADMIN', // Always ADMIN — cannot create OWNER via dashboard
    permissions: assignedPermissions,
    tokenVersion: 1,
    isActive: true,
    emailVerified: true,
  });

  await recordAuditLog({
    req,
    action: 'ADMIN_CREATED',
    entityType: 'user',
    entityId: String(created._id),
    summary: `Owner created admin account ${created.displayName} <${created.email}>`,
    metadata: { permissions: assignedPermissions },
  });

  sendCreated(res, {
    id: String(created._id),
    displayName: created.displayName,
    email: created.email,
    role: created.role,
    permissions: created.permissions,
    isActive: created.isActive,
    createdAt: created.createdAt,
  });
});

export const updateTeamAdmin = asyncHandler(async (req: Request, res: Response) => {
  const target = await User.findById(req.params.id);
  if (!target) throw new NotFoundError('Account not found.');

  if (target.role === 'USER') {
    throw new BadRequestError('Use User Management to manage regular user accounts.');
  }

  const { displayName, email, permissions, newPassword } = req.body as {
    displayName?: string;
    email?: string;
    permissions?: string[];
    newPassword?: string;
  };

  // Prevent unintended changes to OWNER permissions/role
  if (target.role === 'OWNER' && permissions !== undefined) {
    throw new ForbiddenError('Owner retains full unrestricted permissions automatically.');
  }

  const changes: string[] = [];

  if (displayName && displayName.trim() !== target.displayName) {
    target.displayName = displayName.trim();
    changes.push('displayName');
  }

  if (email && email.trim().toLowerCase() !== target.normalizedEmail) {
    const norm = email.trim().toLowerCase();
    const conflict = await User.findOne({ normalizedEmail: norm, _id: { $ne: target._id } }).lean();
    if (conflict) throw new ConflictError('Another account already uses this email.');
    target.email = email.trim();
    target.normalizedEmail = norm;
    changes.push('email');
  }

  let shouldRevokeSessions = false;
  if (target.role === 'ADMIN' && permissions !== undefined) {
    target.permissions = sanitizePermissions(permissions);
    changes.push('permissions');
  }

  if (newPassword && newPassword.trim().length >= 8) {
    target.passwordHash = await hashPassword(newPassword.trim());
    target.tokenVersion = (target.tokenVersion ?? 1) + 1;
    shouldRevokeSessions = true;
    changes.push('passwordReset');
  }

  await target.save();

  if (shouldRevokeSessions) {
    await RefreshToken.updateMany(
      { userId: target._id, revokedAt: { $exists: false } },
      { $set: { revokedAt: new Date() } }
    );
  }

  await recordAuditLog({
    req,
    action: changes.includes('permissions') ? 'ADMIN_PERMISSIONS_UPDATED' : 'ADMIN_UPDATED',
    entityType: 'user',
    entityId: String(target._id),
    summary: `Updated admin ${target.displayName} (${changes.join(', ') || 'no changes'})`,
    metadata: target.role === 'ADMIN' ? { permissions: target.permissions } : undefined,
  });

  sendSuccess(res, {
    id: String(target._id),
    displayName: target.displayName,
    email: target.email,
    role: target.role,
    permissions: target.permissions,
    isActive: target.isActive,
  });
});

export const setTeamAdminSuspension = asyncHandler(async (req: Request, res: Response) => {
  const target = await User.findById(req.params.id);
  if (!target || target.role === 'USER') throw new NotFoundError('Admin account not found.');

  const { suspended, reason } = req.body as { suspended: boolean; reason?: string };

  if (target.role === 'OWNER' && suspended) {
    const activeOwners = await countActiveOwners();
    if (activeOwners <= 1) {
      throw new ConflictError('Cannot suspend the last active Owner account.');
    }
    if (String(target._id) === req.user!.id) {
      throw new ConflictError('You cannot suspend your own active Owner account.');
    }
  }

  target.isActive = !suspended;
  target.suspendedAt = suspended ? new Date() : null;
  target.suspendedReason = suspended ? (reason || '').slice(0, 300) : '';
  if (suspended) {
    target.tokenVersion = (target.tokenVersion ?? 1) + 1;
  }
  await target.save();

  if (suspended) {
    await RefreshToken.updateMany(
      { userId: target._id, revokedAt: { $exists: false } },
      { $set: { revokedAt: new Date() } }
    );
  }

  await recordAuditLog({
    req,
    action: suspended ? 'ADMIN_SUSPENDED' : 'ADMIN_REACTIVATED',
    entityType: 'user',
    entityId: String(target._id),
    summary: `${suspended ? 'Suspended' : 'Reactivated'} ${target.role} account ${target.displayName} <${target.email}>`,
    metadata: suspended && reason ? { reason } : undefined,
  });

  sendSuccess(res, {
    id: String(target._id),
    isActive: target.isActive,
    suspendedAt: target.suspendedAt,
    suspendedReason: target.suspendedReason,
  });
});

export const revokeTeamAdminSessions = asyncHandler(async (req: Request, res: Response) => {
  const target = await User.findById(req.params.id);
  if (!target || target.role === 'USER') throw new NotFoundError('Admin account not found.');

  await revokeAllUserSessions(String(target._id));

  await recordAuditLog({
    req,
    action: 'ADMIN_SESSION_REVOKED',
    entityType: 'user',
    entityId: String(target._id),
    summary: `Revoked all active sessions for ${target.displayName} <${target.email}>`,
  });

  sendSuccess(res, { revoked: true });
});

export const removeTeamAdmin = asyncHandler(async (req: Request, res: Response) => {
  const target = await User.findById(req.params.id);
  if (!target || target.role === 'USER') throw new NotFoundError('Admin account not found.');

  if (target.role === 'OWNER') {
    throw new ForbiddenError('Owner accounts cannot be removed from the team dashboard.');
  }
  if (String(target._id) === req.user!.id) {
    throw new ConflictError('You cannot remove your own account.');
  }

  // Immediately revoke sessions and delete ONLY the admin account.
  // All previously published jobs, resources, and companies remain preserved.
  await RefreshToken.deleteMany({ userId: target._id });
  await Bookmark.deleteMany({ userId: target._id });
  await User.deleteOne({ _id: target._id });

  await recordAuditLog({
    req,
    action: 'ADMIN_REMOVED',
    entityType: 'user',
    entityId: String(target._id),
    summary: `Removed admin account ${target.displayName} <${target.email}> (published content preserved)`,
  });

  sendSuccess(res, { removed: true, contentPreserved: true });
});

// ---------- REGISTERED USER MANAGEMENT (OWNER ONLY) ----------

export const listRegisteredUsers = asyncHandler(async (req: Request, res: Response) => {
  const q = String(req.query.q ?? '').trim();
  const status = String(req.query.status ?? '').toLowerCase();
  const filter: Record<string, unknown> = { role: 'USER' };
  if (status === 'active') filter.isActive = true;
  if (status === 'suspended') filter.isActive = false;
  if (q) {
    const safe = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ displayName: safe }, { email: safe }];
  }

  const users = await User.find(filter).sort({ createdAt: -1 }).limit(150).lean();
  const ids = users.map((u) => u._id);

  const bmCounts = ids.length
    ? await Bookmark.aggregate([
        { $match: { userId: { $in: ids } } },
        { $group: { _id: '$userId', count: { $sum: 1 } } },
      ])
    : [];
  const bmMap = new Map<string, number>(bmCounts.map((b) => [String(b._id), b.count]));

  sendSuccess(
    res,
    users.map((u) => ({
      id: String(u._id),
      displayName: u.displayName,
      email: u.email,
      isActive: Boolean(u.isActive),
      suspendedAt: u.suspendedAt ?? null,
      suspendedReason: u.suspendedReason || '',
      bookmarkCount: bmMap.get(String(u._id)) ?? 0,
      lastLoginAt: u.lastLoginAt ?? null,
      createdAt: u.createdAt,
    }))
  );
});

export const setUserSuspension = asyncHandler(async (req: Request, res: Response) => {
  const target = await User.findOne({ _id: req.params.id, role: 'USER' });
  if (!target) throw new NotFoundError('User account not found.');

  const { suspended, reason } = req.body as { suspended: boolean; reason?: string };
  target.isActive = !suspended;
  target.suspendedAt = suspended ? new Date() : null;
  target.suspendedReason = suspended ? (reason || '').slice(0, 300) : '';
  if (suspended) target.tokenVersion = (target.tokenVersion ?? 1) + 1;
  await target.save();

  if (suspended) {
    await RefreshToken.updateMany(
      { userId: target._id, revokedAt: { $exists: false } },
      { $set: { revokedAt: new Date() } }
    );
  }

  await recordAuditLog({
    req,
    action: suspended ? 'USER_SUSPENDED' : 'USER_REACTIVATED',
    entityType: 'user',
    entityId: String(target._id),
    summary: `${suspended ? 'Suspended' : 'Reactivated'} user ${target.displayName} <${target.email}>`,
  });

  sendSuccess(res, { id: String(target._id), isActive: target.isActive });
});

export const revokeUserSessions = asyncHandler(async (req: Request, res: Response) => {
  const target = await User.findOne({ _id: req.params.id, role: 'USER' });
  if (!target) throw new NotFoundError('User account not found.');
  await revokeAllUserSessions(String(target._id));

  await recordAuditLog({
    req,
    action: 'USER_SESSION_REVOKED',
    entityType: 'user',
    entityId: String(target._id),
    summary: `Revoked active sessions for user ${target.email}`,
  });

  sendSuccess(res, { revoked: true });
});

export const removeRegisteredUser = asyncHandler(async (req: Request, res: Response) => {
  const target = await User.findOne({ _id: req.params.id, role: 'USER' });
  if (!target) throw new NotFoundError('User account not found.');

  await Bookmark.deleteMany({ userId: target._id });
  await RefreshToken.deleteMany({ userId: target._id });
  await User.deleteOne({ _id: target._id });

  await recordAuditLog({
    req,
    action: 'USER_REMOVED',
    entityType: 'user',
    entityId: String(target._id),
    summary: `Deleted user account ${target.email}`,
  });

  sendSuccess(res, { deleted: true });
});

// ---------- LEGAL PAGES MANAGEMENT (OWNER ONLY) ----------

export const listLegalPages = asyncHandler(async (_req: Request, res: Response) => {
  const stored = await LegalPage.find({}).lean();
  const bySlug = new Map(stored.map((p) => [p.slug, p]));

  const pages = LEGAL_PAGE_SLUGS.map((slug) => {
    const found = bySlug.get(slug);
    const fallback = DEFAULT_LEGAL_PAGES[slug];
    return {
      slug,
      title: found?.title ?? fallback.title,
      bodyMarkdown: found?.bodyMarkdown ?? fallback.bodyMarkdown,
      isDraft: found ? Boolean(found.isDraft) : fallback.isDraft,
      updatedAt: found?.updatedAt ?? null,
    };
  });

  sendSuccess(res, pages);
});

export const updateLegalPage = asyncHandler(async (req: Request, res: Response) => {
  const slug = String(req.params.slug ?? '').toLowerCase() as LegalPageSlug;
  if (!LEGAL_PAGE_SLUGS.includes(slug)) {
    throw new NotFoundError('Legal page not found.');
  }

  const { title, bodyMarkdown, isDraft } = req.body as {
    title: string;
    bodyMarkdown: string;
    isDraft?: boolean;
  };

  const updated = await LegalPage.findOneAndUpdate(
    { slug },
    {
      $set: {
        title: title.trim(),
        bodyMarkdown,
        bodyHtml: renderMarkdownToSafeHtml(bodyMarkdown),
        isDraft: typeof isDraft === 'boolean' ? isDraft : false,
        updatedBy: req.user!.id,
      },
    },
    { upsert: true, new: true }
  ).lean();

  await recordAuditLog({
    req,
    action: 'LEGAL_PAGE_UPDATE',
    entityType: 'legal',
    entityId: slug,
    summary: `Owner updated legal page "/${slug}"`,
  });

  sendSuccess(res, updated);
});

// ---------- SECURITY & ACTIVITY AUDIT LOGS (OWNER ONLY) ----------

export const listOwnerAuditLogs = asyncHandler(async (req: Request, res: Response) => {
  const filterType = String(req.query.type ?? 'all').toLowerCase();
  const actionFilter = String(req.query.action ?? '').trim().toUpperCase();
  const query: Record<string, unknown> = {};

  if (filterType === 'security') {
    query.action = { $in: Array.from(SENSITIVE_AUDIT_ACTIONS) };
  }
  if (actionFilter) {
    query.action = actionFilter;
  }

  const logs = await AuditLog.find(query).sort({ createdAt: -1 }).limit(250).lean();
  sendSuccess(
    res,
    logs.map((l) => ({
      id: String(l._id),
      actorName: l.actorName,
      actorRole: l.actorRole,
      action: l.action,
      entityType: l.entityType,
      entityId: l.entityId,
      summary: l.summary,
      metadata: l.metadata ?? null,
      isSensitive: SENSITIVE_AUDIT_ACTIONS.has(l.action),
      createdAt: l.createdAt,
    }))
  );
});

// ---------- FULL PLATFORM DATA EXPORT (OWNER ONLY) ----------

export const exportPlatformData = asyncHandler(async (req: Request, res: Response) => {
  const [settings, legalPages, companies, jobs, resources, assets, reports, users, analyticsSummary] =
    await Promise.all([
      SiteSettings.findOne({ key: 'default' }).lean(),
      LegalPage.find({}).lean(),
      Company.find({}).lean(),
      Job.find({}).lean(),
      Resource.find({}).lean(),
      Asset.find({}).lean(),
      Report.find({}).lean(),
      // Strictly exclude passwordHash, tokenVersion, and secret fields
      User.find({}).select('-passwordHash -__v').lean(),
      AnalyticsEvent.aggregate([
        { $group: { _id: { dayKey: '$dayKey', eventType: '$eventType' }, count: { $sum: 1 } } },
        { $sort: { '_id.dayKey': -1 } },
        { $limit: 500 },
      ]),
    ]);

  const payload = {
    exportedAt: new Date().toISOString(),
    exportedBy: req.user!.displayName,
    note: 'Secrets, credentials, refresh tokens, and password hashes are strictly excluded.',
    counts: {
      companies: companies.length,
      jobs: jobs.length,
      resources: resources.length,
      assets: assets.length,
      reports: reports.length,
      users: users.length,
    },
    settings,
    legalPages,
    companies,
    jobs,
    resources,
    assets,
    reports,
    users,
    analyticsAggregates: analyticsSummary,
  };

  await recordAuditLog({
    req,
    action: 'DATA_EXPORT',
    entityType: 'platform',
    entityId: 'full-export',
    summary: `Owner exported platform data (${jobs.length} jobs, ${resources.length} resources, ${users.length} users)`,
  });

  const dateStamp = new Date().toISOString().slice(0, 10);
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="getjoboffcampus-export-${dateStamp}.json"`);
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).send(JSON.stringify(payload, null, 2));
});
