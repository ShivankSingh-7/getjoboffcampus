import type { Request, Response } from 'express';
import { Bookmark, Job, Resource, User, type IJob, type IResource } from '../models/index.js';
import { normalizeTags } from '../services/slug.js';
import { serializeJobCard, serializeResourceCard, serializeUser } from '../services/serializers.js';
import { NotFoundError } from '../utils/errors.js';
import { asyncHandler, sendCreated, sendSuccess } from '../utils/response.js';
import { env } from '../config/env.js';

export const listBookmarks = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const bookmarks = await Bookmark.find({ userId }).sort({ createdAt: -1 }).lean();

  const jobIds = bookmarks.filter((b) => b.targetType === 'job').map((b) => b.targetId);
  const resourceIds = bookmarks.filter((b) => b.targetType === 'resource').map((b) => b.targetId);

  const [jobs, resources] = await Promise.all([
    jobIds.length ? Job.find({ _id: { $in: jobIds }, editorialState: 'PUBLISHED' }).lean() : [],
    resourceIds.length
      ? Resource.find({ _id: { $in: resourceIds }, editorialState: 'PUBLISHED' }).lean()
      : [],
  ]);

  const now = new Date();
  const jobMap = new Map((jobs as unknown as IJob[]).map((j) => [String(j._id), serializeJobCard(j, now)]));
  const resourceMap = new Map(
    (resources as unknown as IResource[]).map((r) => [String(r._id), serializeResourceCard(r)])
  );

  const savedJobs = bookmarks
    .filter((b) => b.targetType === 'job' && jobMap.has(String(b.targetId)))
    .map((b) => ({ bookmarkId: String(b._id), savedAt: b.createdAt, job: jobMap.get(String(b.targetId))! }));

  const savedResources = bookmarks
    .filter((b) => b.targetType === 'resource' && resourceMap.has(String(b.targetId)))
    .map((b) => ({
      bookmarkId: String(b._id),
      savedAt: b.createdAt,
      resource: resourceMap.get(String(b.targetId))!,
    }));

  sendSuccess(res, {
    jobs: savedJobs,
    resources: savedResources,
    ids: bookmarks.map((b) => ({ targetType: b.targetType, targetId: String(b.targetId) })),
  });
});

export const addBookmark = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const { targetType, targetId } = req.body as { targetType: 'job' | 'resource'; targetId: string };

  if (targetType === 'job') {
    const exists = await Job.findOne({ _id: targetId, editorialState: 'PUBLISHED' }).select('_id').lean();
    if (!exists) throw new NotFoundError('Job not found.');
  } else {
    const exists = await Resource.findOne({ _id: targetId, editorialState: 'PUBLISHED' }).select('_id').lean();
    if (!exists) throw new NotFoundError('Study resource not found.');
  }

  const existing = await Bookmark.findOne({ userId, targetType, targetId }).lean();
  if (existing) {
    sendSuccess(res, { saved: true, id: String(existing._id) });
    return;
  }

  const bm = await Bookmark.create({ userId, targetType, targetId });
  if (targetType === 'job') {
    void Job.updateOne({ _id: targetId }, { $inc: { 'stats.saveCount': 1 } }).catch(() => undefined);
  } else {
    void Resource.updateOne({ _id: targetId }, { $inc: { 'stats.saveCount': 1 } }).catch(() => undefined);
  }

  sendCreated(res, { saved: true, id: String(bm._id) });
});

export const removeBookmark = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const targetType = String(req.params.targetType ?? '');
  const targetId = String(req.params.targetId ?? '');

  if (!['job', 'resource'].includes(targetType)) {
    throw new NotFoundError('Bookmark not found.');
  }

  const deleted = await Bookmark.findOneAndDelete({ userId, targetType, targetId });
  if (deleted) {
    if (targetType === 'job') {
      void Job.updateOne({ _id: targetId, 'stats.saveCount': { $gt: 0 } }, { $inc: { 'stats.saveCount': -1 } }).catch(
        () => undefined
      );
    } else {
      void Resource.updateOne(
        { _id: targetId, 'stats.saveCount': { $gt: 0 } },
        { $inc: { 'stats.saveCount': -1 } }
      ).catch(() => undefined);
    }
  }

  sendSuccess(res, { saved: false });
});

export const updatePreferences = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findById(req.user!.id);
  if (!user) throw new NotFoundError('Account not found.');

  const body = req.body as {
    displayName?: string;
    skills?: string[];
    preferredRoles?: string[];
    preferredLocations?: string[];
    batchYears?: number[];
    alertConsent?: boolean;
  };

  if (body.displayName) user.displayName = body.displayName.trim();
  if (body.skills) user.preferences.skills = normalizeTags(body.skills);
  if (body.preferredRoles) user.preferences.preferredRoles = body.preferredRoles.map((r) => r.trim()).filter(Boolean);
  if (body.preferredLocations) {
    user.preferences.preferredLocations = body.preferredLocations.map((l) => l.trim()).filter(Boolean);
  }
  if (body.batchYears) user.preferences.batchYears = Array.from(new Set(body.batchYears));
  if (typeof body.alertConsent === 'boolean') user.preferences.alertConsent = body.alertConsent;

  await user.save();
  sendSuccess(res, {
    user: serializeUser(user),
    emailAlertsAvailable: env.EMAIL_ENABLED,
  });
});

export const getMatchingJobsForUser = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findById(req.user!.id).lean();
  if (!user) throw new NotFoundError('Account not found.');

  const now = new Date();
  const prefs = user.preferences ?? { skills: [], preferredLocations: [], batchYears: [], preferredRoles: [] };
  const orConditions: Record<string, unknown>[] = [];

  if (prefs.skills?.length) orConditions.push({ skills: { $in: prefs.skills } });
  if (prefs.batchYears?.length) orConditions.push({ batchYears: { $in: prefs.batchYears } });

  const jobs = await Job.find({
    editorialState: 'PUBLISHED',
    $and: [
      { $or: [{ archivedAt: null }, { archivedAt: { $exists: false } }, { archivedAt: { $gt: now } }] },
      {
        $or: [
          { manualExpiredAt: null },
          { manualExpiredAt: { $exists: false } },
          { manualExpiredAt: { $gt: now } },
        ],
      },
      {
        $or: [
          { deadlineMode: { $in: ['OPEN_UNTIL_FILLED', 'NOT_DISCLOSED'] } },
          { deadlineAt: null },
          { deadlineAt: { $gte: now } },
        ],
      },
      ...(orConditions.length ? [{ $or: orConditions }] : []),
    ],
  })
    .sort({ publishedAt: -1 })
    .limit(12)
    .lean();

  sendSuccess(res, {
    jobs: (jobs as unknown as IJob[]).map((j) => serializeJobCard(j, now)),
    hasPreferences: Boolean(prefs.skills?.length || prefs.batchYears?.length),
    emailAlertsAvailable: env.EMAIL_ENABLED,
  });
});
