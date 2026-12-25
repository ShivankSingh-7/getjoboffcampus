import type { Request, Response } from 'express';
import type { FilterQuery } from 'mongoose';
import { Job, Resource, type IJob } from '../models/index.js';
import {
  computeJobLifecycle,
  RECENT_EXPIRED_WINDOW_MS,
} from '../services/lifecycle.js';
import { matchResourcesForJob } from '../services/resourceMatcher.js';
import { isSafeHttpsUrl } from '../services/sanitize.js';
import { recordAnalyticsEvent } from '../services/analytics.js';
import { escapeRegex, normalizeTag } from '../services/slug.js';
import { serializeJobCard, serializeJobDetail, serializeResourceCard } from '../services/serializers.js';
import { NotFoundError, GoneErrorFallback } from './jobHelpers.js';
import { asyncHandler, buildPagination, sendPaginated, sendSuccess } from '../utils/response.js';
import { env } from '../config/env.js';

function buildActiveDateFilter(now: Date): FilterQuery<IJob> {
  return {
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
    ],
  };
}

function buildRecentExpiredFilter(now: Date): FilterQuery<IJob> {
  const cutoff = new Date(now.getTime() - RECENT_EXPIRED_WINDOW_MS);
  return {
    editorialState: 'PUBLISHED',
    $and: [
      { $or: [{ archivedAt: null }, { archivedAt: { $exists: false } }, { archivedAt: { $gt: now } }] },
      {
        $or: [
          { manualExpiredAt: { $lte: now, $gt: cutoff } },
          { deadlineMode: 'SPECIFIC_DATE', deadlineAt: { $lt: now, $gt: cutoff } },
        ],
      },
    ],
  };
}

export const listJobs = asyncHandler(async (req: Request, res: Response) => {
  const now = new Date();
  const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1);
  const limit = Math.min(30, Math.max(1, Number.parseInt(String(req.query.limit ?? '12'), 10) || 12));

  const statusFilter = String(req.query.status ?? 'active').toLowerCase();
  const baseFilter: FilterQuery<IJob> =
    statusFilter === 'recent-expired' ? buildRecentExpiredFilter(now) : buildActiveDateFilter(now);

  const andClauses: FilterQuery<IJob>[] = [...((baseFilter.$and as FilterQuery<IJob>[]) ?? [])];

  const q = String(req.query.q ?? '').trim();
  if (q) {
    const safeRegex = new RegExp(escapeRegex(q), 'i');
    andClauses.push({
      $or: [
        { title: safeRegex },
        { companyNameSnapshot: safeRegex },
        { skills: safeRegex },
        { category: safeRegex },
      ],
    });
  }

  const location = String(req.query.location ?? '').trim();
  if (location) {
    const locRegex = new RegExp(escapeRegex(location), 'i');
    andClauses.push({
      $or: [
        { 'locations.label': locRegex },
        { 'locations.city': locRegex },
        { 'locations.state': locRegex },
        ...(location.toLowerCase().includes('remote') ? [{ workMode: 'remote' }] : []),
      ],
    });
  }

  const category = String(req.query.category ?? '').trim().toLowerCase();
  if (category && category !== 'all') {
    andClauses.push({ category });
  }

  const type = String(req.query.type ?? '').trim().toLowerCase();
  if (type && type !== 'all') {
    andClauses.push({ employmentType: type });
  }

  const segment = String(req.query.segment ?? '').trim().toLowerCase();
  if (segment === 'fresher') {
    andClauses.push({ candidateSegment: { $in: ['fresher', 'both'] } });
  } else if (segment === 'experienced') {
    andClauses.push({ candidateSegment: { $in: ['experienced', 'both'] } });
  }

  const workMode = String(req.query.workMode ?? '').trim().toLowerCase();
  if (['remote', 'hybrid', 'on-site'].includes(workMode)) {
    andClauses.push({ workMode });
  }

  const qualification = String(req.query.qualification ?? '').trim();
  if (qualification) {
    andClauses.push({ qualifications: new RegExp(escapeRegex(qualification), 'i') });
  }

  const branch = String(req.query.branch ?? '').trim();
  if (branch) {
    andClauses.push({ branches: new RegExp(escapeRegex(branch), 'i') });
  }

  const batch = Number.parseInt(String(req.query.batch ?? ''), 10);
  if (!Number.isNaN(batch) && batch >= 2000 && batch <= 2035) {
    andClauses.push({ batchYears: batch });
  }

  const skill = String(req.query.skill ?? '').trim();
  if (skill) {
    andClauses.push({ skills: normalizeTag(skill) });
  }

  const minExpParam = req.query.minExp !== undefined ? Number(req.query.minExp) : NaN;
  const maxExpParam = req.query.maxExp !== undefined ? Number(req.query.maxExp) : NaN;
  if (!Number.isNaN(minExpParam) || !Number.isNaN(maxExpParam)) {
    // Never treat missing/undisclosed experience as 0
    andClauses.push({ 'experience.disclosed': true });
    if (!Number.isNaN(minExpParam)) {
      andClauses.push({ 'experience.maxYears': { $gte: minExpParam } });
    }
    if (!Number.isNaN(maxExpParam)) {
      andClauses.push({ 'experience.minYears': { $lte: maxExpParam } });
    }
  }

  const minSalaryParam = req.query.minSalary !== undefined ? Number(req.query.minSalary) : NaN;
  if (!Number.isNaN(minSalaryParam) && minSalaryParam > 0) {
    // Never treat undisclosed salary as 0
    andClauses.push({
      'compensation.disclosed': true,
      $or: [
        { 'compensation.max': { $gte: minSalaryParam } },
        { 'compensation.min': { $gte: minSalaryParam } },
      ],
    });
  }

  if (req.query.featured === 'true') {
    andClauses.push({ isFeatured: true });
  }

  if (req.query.closingSoon === 'true' && statusFilter !== 'recent-expired') {
    const twoDaysAhead = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
    andClauses.push({
      deadlineMode: 'SPECIFIC_DATE',
      deadlineAt: { $gte: now, $lte: twoDaysAhead },
    });
  }

  const finalQuery: FilterQuery<IJob> = {
    editorialState: 'PUBLISHED',
    $and: andClauses,
  };

  const sortParam = String(req.query.sort ?? 'newest');
  const sortSpec: Record<string, 1 | -1> =
    sortParam === 'deadline'
      ? { deadlineAt: 1, publishedAt: -1 }
      : { publishedAt: -1, _id: -1 };

  const [total, items] = await Promise.all([
    Job.countDocuments(finalQuery),
    Job.find(finalQuery)
      .sort(sortSpec)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  let serialized = (items as unknown as IJob[]).map((job) => serializeJobCard(job, now));

  // Fine-grained IST calendar-day closingSoon filter
  if (req.query.closingSoon === 'true' && statusFilter !== 'recent-expired') {
    serialized = serialized.filter((j) => j.lifecycleStatus === 'CLOSING_SOON');
  }

  sendPaginated(res, serialized, buildPagination(page, limit, total), {
    statusFilter,
  });
});

export const getJobBySlug = asyncHandler(async (req: Request, res: Response) => {
  const slug = String(req.params.slug ?? '').trim().toLowerCase();
  const now = new Date();

  let job = await Job.findOne({ slug, editorialState: 'PUBLISHED' });
  let redirectToSlug: string | null = null;

  if (!job) {
    // Check immutable slug aliases
    const aliasMatch = await Job.findOne({ slugAliases: slug, editorialState: 'PUBLISHED' });
    if (aliasMatch) {
      job = aliasMatch;
      redirectToSlug = aliasMatch.slug;
    }
  }

  if (!job) {
    throw new NotFoundError('Job posting not found.');
  }

  // Non-blocking aggregate view counter
  void Job.updateOne({ _id: job._id }, { $inc: { 'stats.views': 1 } }).catch(() => undefined);

  // Compute matched published resources
  const publishedResources = await Resource.find({ editorialState: 'PUBLISHED' })
    .sort({ publishedAt: -1 })
    .limit(100)
    .lean();

  const matches = matchResourcesForJob({
    jobSkills: job.skills ?? [],
    jobCategory: job.category,
    resources: publishedResources.map((r) => ({
      ...r,
      id: String(r._id),
      tags: r.tags ?? [],
      category: r.category,
      editorialState: r.editorialState,
    })),
    pinnedResourceIds: (job.pinnedResourceIds ?? []).map(String),
    excludedResourceIds: (job.excludedResourceIds ?? []).map(String),
    limit: 6,
  });

  // Similar active jobs
  const similarRaw = await Job.find({
    _id: { $ne: job._id },
    ...buildActiveDateFilter(now),
    $or: [
      { category: job.category },
      ...(job.skills?.length ? [{ skills: { $in: job.skills.slice(0, 5) } }] : []),
    ],
  })
    .sort({ publishedAt: -1 })
    .limit(4)
    .lean();

  sendSuccess(res, {
    job: serializeJobDetail(job, now, false),
    redirectToSlug,
    resources: matches.map((m) => ({
      ...serializeResourceCard(m.resource as never),
      matchedSkills: m.matchedSkills,
      isManualPin: m.isManualPin,
    })),
    similarJobs: (similarRaw as unknown as IJob[]).map((j) => serializeJobCard(j, now)),
  });
});

export const getJobRelated = asyncHandler(async (req: Request, res: Response) => {
  const slug = String(req.params.slug ?? '').trim().toLowerCase();
  const now = new Date();
  const job = await Job.findOne({ slug, editorialState: 'PUBLISHED' }).lean();
  if (!job) throw new NotFoundError('Job posting not found.');

  const similarRaw = await Job.find({
    _id: { $ne: job._id },
    ...buildActiveDateFilter(now),
    $or: [
      { category: job.category },
      ...(job.skills?.length ? [{ skills: { $in: job.skills.slice(0, 5) } }] : []),
    ],
  })
    .sort({ publishedAt: -1 })
    .limit(6)
    .lean();

  sendSuccess(res, (similarRaw as unknown as IJob[]).map((j) => serializeJobCard(j, now)));
});

export const getJobResources = asyncHandler(async (req: Request, res: Response) => {
  const slug = String(req.params.slug ?? '').trim().toLowerCase();
  const job = await Job.findOne({ slug, editorialState: 'PUBLISHED' }).lean();
  if (!job) throw new NotFoundError('Job posting not found.');

  const publishedResources = await Resource.find({ editorialState: 'PUBLISHED' })
    .sort({ publishedAt: -1 })
    .limit(100)
    .lean();

  const matches = matchResourcesForJob({
    jobSkills: job.skills ?? [],
    jobCategory: job.category,
    resources: publishedResources.map((r) => ({
      ...r,
      id: String(r._id),
      tags: r.tags ?? [],
      category: r.category,
      editorialState: r.editorialState,
    })),
    pinnedResourceIds: (job.pinnedResourceIds ?? []).map(String),
    excludedResourceIds: (job.excludedResourceIds ?? []).map(String),
    limit: 6,
  });

  sendSuccess(
    res,
    matches.map((m) => ({
      ...serializeResourceCard(m.resource as never),
      matchedSkills: m.matchedSkills,
      isManualPin: m.isManualPin,
    }))
  );
});

/**
 * Authorizes outbound Apply Now redirect exclusively from the stored job ID/slug.
 * Never accepts arbitrary target URLs from query parameters (prevents open redirects).
 */
export const redirectToApply = asyncHandler(async (req: Request, res: Response) => {
  const slug = String(req.params.slug ?? '').trim().toLowerCase();
  const now = new Date();

  const job = await Job.findOne({ slug, editorialState: 'PUBLISHED' }).lean();
  if (!job) {
    throw new NotFoundError('Job posting not found.');
  }

  const lifecycle = computeJobLifecycle(
    {
      editorialState: job.editorialState,
      deadlineMode: job.deadlineMode,
      deadlineAt: job.deadlineAt,
      manualExpiredAt: job.manualExpiredAt,
      archivedAt: job.archivedAt,
    },
    now
  );

  if (!lifecycle.isApplyAllowed) {
    throw new GoneErrorFallback('This job opening has closed or been archived. Explore similar active roles instead.');
  }

  if (!job.applyUrl || !isSafeHttpsUrl(job.applyUrl, !env.isProduction)) {
    throw new GoneErrorFallback('The official application link for this job is currently unavailable.');
  }

  // Non-blocking outbound click tracking (never delays or blocks redirect)
  void Job.updateOne({ _id: job._id }, { $inc: { 'stats.applyClicks': 1 } }).catch(() => undefined);
  void recordAnalyticsEvent({
    eventType: 'job_apply_click',
    targetType: 'job',
    targetId: String(job._id),
    targetSlug: job.slug,
    source: typeof req.query.utm_source === 'string' ? req.query.utm_source : req.header('referer'),
    medium: typeof req.query.utm_medium === 'string' ? req.query.utm_medium : undefined,
    campaign: typeof req.query.utm_campaign === 'string' ? req.query.utm_campaign : undefined,
  });

  res.setHeader('Cache-Control', 'no-store');
  res.redirect(302, job.applyUrl);
});
