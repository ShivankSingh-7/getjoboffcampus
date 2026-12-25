import type { Request, Response } from 'express';
import type { FilterQuery } from 'mongoose';
import { Asset, Company, Job, Resource, type IJob } from '../models/index.js';
import { buildJobSlug, escapeRegex, normalizeTags, normalizeText, slugify } from '../services/slug.js';
import { renderMarkdownToSafeHtml } from '../services/sanitize.js';
import { findDuplicatesInList } from '../services/duplicateDetector.js';
import { matchResourcesForJob } from '../services/resourceMatcher.js';
import { serializeJobDetail, serializeResourceCard } from '../services/serializers.js';
import { recordAuditLog } from '../services/audit.js';
import { parseDeadlineInput } from '../utils/dates.js';
import { validateJobForPublish } from '../validation/schemas.js';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../utils/errors.js';
import { asyncHandler, buildPagination, sendCreated, sendPaginated, sendSuccess } from '../utils/response.js';
import { env } from '../config/env.js';

function sanitizeJobSections(sections: Record<string, string | undefined> | undefined) {
  const src = sections ?? {};
  return {
    aboutCompany: renderMarkdownToSafeHtml(src.aboutCompany),
    overview: renderMarkdownToSafeHtml(src.overview),
    responsibilities: renderMarkdownToSafeHtml(src.responsibilities),
    requiredQualifications: renderMarkdownToSafeHtml(src.requiredQualifications),
    preferredQualifications: renderMarkdownToSafeHtml(src.preferredQualifications),
    selectionProcess: renderMarkdownToSafeHtml(src.selectionProcess),
    additionalDetails: renderMarkdownToSafeHtml(src.additionalDetails),
  };
}

async function generateUniqueJobSlug(companyName: string, title: string, suggested?: string): Promise<string> {
  if (suggested && suggested.trim()) {
    const clean = slugify(suggested, 76);
    const exists = await Job.findOne({ $or: [{ slug: clean }, { slugAliases: clean }] }).lean();
    if (!exists) return clean;
  }
  const year = new Date().getFullYear();
  for (let i = 0; i < 6; i++) {
    const candidate = buildJobSlug(companyName || 'job', title || 'opening', year);
    const exists = await Job.findOne({ $or: [{ slug: candidate }, { slugAliases: candidate }] }).lean();
    if (!exists) return candidate;
  }
  return `${slugify(title || 'job', 48)}-${Date.now().toString(36)}`;
}

async function checkDuplicatesForJob(params: {
  companyId: string;
  title: string;
  externalRef?: string;
  applyUrl?: string;
  excludeJobId?: string;
}) {
  const existing = await Job.find({
    editorialState: { $ne: 'WITHDRAWN' },
    ...(params.excludeJobId ? { _id: { $ne: params.excludeJobId } } : {}),
  })
    .select('_id slug title companyId externalRef applyUrl editorialState')
    .limit(500)
    .lean();

  return findDuplicatesInList(
    params,
    existing.map((e) => ({
      id: String(e._id),
      slug: e.slug,
      title: e.title,
      companyId: String(e.companyId),
      externalRef: e.externalRef,
      applyUrl: e.applyUrl,
      editorialState: e.editorialState,
    }))
  );
}

async function updateAssetRefs(oldIds: string[], newIds: string[]) {
  const oldSet = new Set(oldIds.filter(Boolean));
  const newSet = new Set(newIds.filter(Boolean));
  for (const id of newSet) {
    if (!oldSet.has(id)) {
      await Asset.updateOne({ _id: id }, { $inc: { referenceCount: 1 } }).catch(() => undefined);
    }
  }
  for (const id of oldSet) {
    if (!newSet.has(id)) {
      await Asset.updateOne({ _id: id, referenceCount: { $gt: 0 } }, { $inc: { referenceCount: -1 } }).catch(
        () => undefined
      );
    }
  }
}

export const listAdminJobs = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(String(req.query.limit ?? '15'), 10) || 15));

  const query: FilterQuery<IJob> = {};
  const state = String(req.query.state ?? '').toUpperCase();
  if (['DRAFT', 'SCHEDULED', 'PUBLISHED', 'WITHDRAWN'].includes(state)) {
    query.editorialState = state;
  }

  const q = String(req.query.q ?? '').trim();
  if (q) {
    const safeRegex = new RegExp(escapeRegex(q), 'i');
    query.$or = [
      { title: safeRegex },
      { companyNameSnapshot: safeRegex },
      { slug: safeRegex },
      { skills: safeRegex },
    ];
  }

  const sortKey = String(req.query.sort ?? 'updated');
  const sortSpec: Record<string, 1 | -1> =
    sortKey === 'deadline'
      ? { deadlineAt: 1, updatedAt: -1 }
      : sortKey === 'views'
        ? { 'stats.views': -1 }
        : sortKey === 'published'
          ? { publishedAt: -1, updatedAt: -1 }
          : { updatedAt: -1 };

  const [total, items] = await Promise.all([
    Job.countDocuments(query),
    Job.find(query)
      .sort(sortSpec)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  const now = new Date();
  sendPaginated(
    res,
    (items as unknown as IJob[]).map((j) => serializeJobDetail(j, now, true)),
    buildPagination(page, limit, total)
  );
});

export const getAdminJob = asyncHandler(async (req: Request, res: Response) => {
  const job = await Job.findById(req.params.id);
  if (!job) throw new NotFoundError('Job not found.');
  sendSuccess(res, serializeJobDetail(job, new Date(), true));
});

export const checkJobDuplicates = asyncHandler(async (req: Request, res: Response) => {
  const { companyId, title, externalRef, applyUrl, excludeJobId } = req.body as {
    companyId?: string;
    title?: string;
    externalRef?: string;
    applyUrl?: string;
    excludeJobId?: string;
  };
  if (!companyId || !title) {
    sendSuccess(res, { duplicates: [] });
    return;
  }
  const duplicates = await checkDuplicatesForJob({
    companyId,
    title,
    externalRef,
    applyUrl,
    excludeJobId,
  });
  sendSuccess(res, { duplicates });
});

export const suggestResourcesForDraft = asyncHandler(async (req: Request, res: Response) => {
  const skills = Array.isArray(req.body?.skills) ? req.body.skills.map(String) : [];
  const category = String(req.body?.category ?? 'software');
  const pinnedResourceIds = Array.isArray(req.body?.pinnedResourceIds)
    ? req.body.pinnedResourceIds.map(String)
    : [];
  const excludedResourceIds = Array.isArray(req.body?.excludedResourceIds)
    ? req.body.excludedResourceIds.map(String)
    : [];

  const publishedResources = await Resource.find({ editorialState: 'PUBLISHED' })
    .sort({ publishedAt: -1 })
    .limit(150)
    .lean();

  const matches = matchResourcesForJob({
    jobSkills: skills,
    jobCategory: category,
    resources: publishedResources.map((r) => ({
      ...r,
      id: String(r._id),
      tags: r.tags ?? [],
      category: r.category,
      editorialState: r.editorialState,
    })),
    pinnedResourceIds,
    excludedResourceIds,
    limit: 12,
  });

  sendSuccess(
    res,
    matches.map((m) => ({
      ...serializeResourceCard(m.resource as never),
      matchedSkills: m.matchedSkills,
      isManualPin: m.isManualPin,
      score: m.score,
    }))
  );
});

export const createJob = asyncHandler(async (req: Request, res: Response) => {
  const data = req.body;

  let companyName = 'Draft Company';
  let companyLogo = '';
  let companyObjId = data.companyId;

  if (data.companyId) {
    const company = await Company.findById(data.companyId).lean();
    if (!company) throw new BadRequestError('Selected company does not exist.');
    companyName = company.name;
    companyLogo = company.logoUrl || '';
    companyObjId = String(company._id);
  } else {
    throw new ValidationError('Please select or create a company first.', {
      companyId: ['Company is required'],
    });
  }

  let deadlineAt: Date | null = null;
  let deadlineDateOnly = true;
  if (data.deadlineMode === 'SPECIFIC_DATE' && data.deadlineInput) {
    const parsed = parseDeadlineInput(data.deadlineInput);
    deadlineAt = parsed.deadlineAt;
    deadlineDateOnly = parsed.dateOnly;
  }

  const slug = await generateUniqueJobSlug(companyName, data.title, data.suggestedSlug);
  const newAssetIds = [
    ...(data.featuredImage?.assetId ? [data.featuredImage.assetId] : []),
    ...(data.galleryImages ?? []).map((g: { assetId?: string }) => g.assetId).filter(Boolean),
  ];

  const job = await Job.create({
    companyId: companyObjId,
    companyNameSnapshot: companyName,
    companyLogoSnapshot: companyLogo,
    slug,
    slugLocked: false,
    title: data.title || 'Untitled Draft',
    normalizedTitle: normalizeText(data.title || 'Untitled Draft'),
    category: (data.category || 'software').toLowerCase(),
    employmentType: data.employmentType,
    candidateSegment: data.candidateSegment,
    locations: data.locations ?? [],
    workMode: data.workMode,
    compensation: {
      disclosed: Boolean(data.compensation?.disclosed),
      min: data.compensation?.min ?? undefined,
      max: data.compensation?.max ?? undefined,
      currency: data.compensation?.currency || 'INR',
      frequency: data.compensation?.frequency,
      displayText: data.compensation?.displayText || undefined,
    },
    qualifications: data.qualifications ?? [],
    branches: data.branches ?? [],
    batchYears: Array.from(new Set(data.batchYears ?? [])),
    experience: {
      disclosed: Boolean(data.experience?.disclosed),
      minYears: data.experience?.minYears ?? undefined,
      maxYears: data.experience?.maxYears ?? undefined,
    },
    skills: normalizeTags(data.skills),
    otherCriteria: data.otherCriteria || undefined,
    sections: sanitizeJobSections(data.sections),
    applyUrl: data.applyUrl || undefined,
    sourceUrl: data.sourceUrl || undefined,
    externalRef: data.externalRef || undefined,
    deadlineMode: data.deadlineMode,
    deadlineAt,
    deadlineDateOnly,
    timezone: env.SITE_TIMEZONE,
    verifiedAt: data.verifiedAt ? new Date(data.verifiedAt) : data.editorConfirmed ? new Date() : null,
    editorConfirmed: Boolean(data.editorConfirmed),
    duplicateOverride: Boolean(data.duplicateOverride),
    featuredImage: data.featuredImage || undefined,
    galleryImages: (data.galleryImages ?? []).slice(0, env.MAX_JOB_EXTRA_IMAGES),
    pinnedResourceIds: data.pinnedResourceIds ?? [],
    excludedResourceIds: data.excludedResourceIds ?? [],
    editorialState: 'DRAFT',
    isFeatured: Boolean(data.isFeatured),
    seo: data.seo ?? {},
    createdBy: req.user!.id,
    updatedBy: req.user!.id,
    version: 1,
  });

  await updateAssetRefs([], newAssetIds);

  await recordAuditLog({
    req,
    action: 'JOB_CREATE_DRAFT',
    entityType: 'job',
    entityId: String(job._id),
    summary: `Created job draft "${job.title}" (${job.companyNameSnapshot})`,
  });

  sendCreated(res, serializeJobDetail(job, new Date(), true));
});

export const updateJob = asyncHandler(async (req: Request, res: Response) => {
  const job = await Job.findById(req.params.id);
  if (!job) throw new NotFoundError('Job not found.');

  const data = req.body;
  // Optimistic concurrency protection against silent overwrite by another editor
  if (data.version && data.version !== job.version) {
    throw new ConflictError(
      'This job was updated by another editor. Please reload the latest version before saving.',
      { currentVersion: job.version },
      'VERSION_CONFLICT'
    );
  }

  const oldAssetIds = [
    ...(job.featuredImage?.assetId ? [String(job.featuredImage.assetId)] : []),
    ...(job.galleryImages ?? []).map((g) => (g.assetId ? String(g.assetId) : '')).filter(Boolean),
  ];

  if (data.companyId && String(data.companyId) !== String(job.companyId)) {
    const company = await Company.findById(data.companyId).lean();
    if (!company) throw new BadRequestError('Selected company does not exist.');
    job.companyId = company._id as never;
    job.companyNameSnapshot = company.name;
    job.companyLogoSnapshot = company.logoUrl || '';
  }

  // Slug remains IMMUTABLE once published (slugLocked === true)
  if (!job.slugLocked && data.suggestedSlug && data.suggestedSlug.trim()) {
    const candidate = slugify(data.suggestedSlug, 76);
    if (candidate !== job.slug) {
      const taken = await Job.findOne({
        _id: { $ne: job._id },
        $or: [{ slug: candidate }, { slugAliases: candidate }],
      }).lean();
      if (!taken) job.slug = candidate;
    }
  }

  job.title = data.title || job.title;
  job.normalizedTitle = normalizeText(job.title);
  job.category = (data.category || job.category).toLowerCase();
  job.employmentType = data.employmentType;
  job.candidateSegment = data.candidateSegment;
  job.locations = data.locations ?? [];
  job.workMode = data.workMode;
  job.compensation = {
    disclosed: Boolean(data.compensation?.disclosed),
    min: data.compensation?.min ?? undefined,
    max: data.compensation?.max ?? undefined,
    currency: data.compensation?.currency || 'INR',
    frequency: data.compensation?.frequency,
    displayText: data.compensation?.displayText || undefined,
  };
  job.qualifications = data.qualifications ?? [];
  job.branches = data.branches ?? [];
  job.batchYears = Array.from(new Set(data.batchYears ?? []));
  job.experience = {
    disclosed: Boolean(data.experience?.disclosed),
    minYears: data.experience?.minYears ?? undefined,
    maxYears: data.experience?.maxYears ?? undefined,
  };
  job.skills = normalizeTags(data.skills);
  job.otherCriteria = data.otherCriteria || undefined;
  job.sections = sanitizeJobSections(data.sections);
  job.applyUrl = data.applyUrl || undefined;
  job.sourceUrl = data.sourceUrl || undefined;
  job.externalRef = data.externalRef || undefined;
  job.deadlineMode = data.deadlineMode;
  if (data.deadlineMode === 'SPECIFIC_DATE' && data.deadlineInput) {
    const parsed = parseDeadlineInput(data.deadlineInput);
    job.deadlineAt = parsed.deadlineAt;
    job.deadlineDateOnly = parsed.dateOnly;
  } else if (data.deadlineMode !== 'SPECIFIC_DATE') {
    job.deadlineAt = null;
  }
  job.verifiedAt = data.verifiedAt ? new Date(data.verifiedAt) : job.verifiedAt;
  job.editorConfirmed = Boolean(data.editorConfirmed);
  job.duplicateOverride = Boolean(data.duplicateOverride);
  job.featuredImage = data.featuredImage || undefined;
  job.galleryImages = (data.galleryImages ?? []).slice(0, env.MAX_JOB_EXTRA_IMAGES);
  job.pinnedResourceIds = data.pinnedResourceIds ?? [];
  job.excludedResourceIds = data.excludedResourceIds ?? [];
  job.isFeatured = Boolean(data.isFeatured);
  job.seo = data.seo ?? {};
  job.version += 1;
  job.updatedBy = req.user!.id as never;

  await job.save();

  const newAssetIds = [
    ...(job.featuredImage?.assetId ? [String(job.featuredImage.assetId)] : []),
    ...(job.galleryImages ?? []).map((g) => (g.assetId ? String(g.assetId) : '')).filter(Boolean),
  ];
  await updateAssetRefs(oldAssetIds, newAssetIds);

  await recordAuditLog({
    req,
    action: 'JOB_UPDATE',
    entityType: 'job',
    entityId: String(job._id),
    summary: `Updated job "${job.title}" (v${job.version})`,
  });

  sendSuccess(res, serializeJobDetail(job, new Date(), true));
});

export const publishJob = asyncHandler(async (req: Request, res: Response) => {
  const job = await Job.findById(req.params.id);
  if (!job) throw new NotFoundError('Job not found.');

  const duplicateOverride = Boolean(req.body?.duplicateOverride ?? job.duplicateOverride);

  const errors = validateJobForPublish({
    companyId: String(job.companyId),
    title: job.title,
    category: job.category,
    employmentType: job.employmentType,
    candidateSegment: job.candidateSegment,
    locations: job.locations,
    workMode: job.workMode,
    compensation: job.compensation,
    qualifications: job.qualifications,
    branches: job.branches,
    batchYears: job.batchYears,
    experience: job.experience,
    skills: job.skills,
    otherCriteria: job.otherCriteria,
    sections: job.sections,
    applyUrl: job.applyUrl,
    sourceUrl: job.sourceUrl,
    externalRef: job.externalRef,
    deadlineMode: job.deadlineMode,
    deadlineInput: job.deadlineAt ? job.deadlineAt.toISOString() : null,
    verifiedAt: job.verifiedAt ? job.verifiedAt.toISOString() : null,
    editorConfirmed: Boolean(req.body?.editorConfirmed ?? job.editorConfirmed),
    duplicateOverride,
    featuredImage: job.featuredImage
      ? {
          assetId: job.featuredImage.assetId ? String(job.featuredImage.assetId) : undefined,
          url: job.featuredImage.url,
          altText: job.featuredImage.altText,
          caption: job.featuredImage.caption,
          order: job.featuredImage.order,
        }
      : undefined,
    galleryImages: (job.galleryImages ?? []).map((g) => ({
      assetId: g.assetId ? String(g.assetId) : undefined,
      url: g.url,
      altText: g.altText,
      caption: g.caption,
      order: g.order,
    })),
    pinnedResourceIds: (job.pinnedResourceIds ?? []).map(String),
    excludedResourceIds: (job.excludedResourceIds ?? []).map(String),
    isFeatured: job.isFeatured,
    seo: job.seo,
    version: job.version,
  });

  if (errors.length > 0) {
    throw new ValidationError('This job cannot be published yet.', { publish: errors });
  }

  // Duplicate check
  const duplicates = await checkDuplicatesForJob({
    companyId: String(job.companyId),
    title: job.title,
    externalRef: job.externalRef,
    applyUrl: job.applyUrl,
    excludeJobId: String(job._id),
  });

  if (duplicates.length > 0 && !duplicateOverride) {
    throw new ConflictError(
      'Possible duplicate job detected. Review the matching post or confirm override to publish.',
      { duplicates },
      'DUPLICATE_DETECTED'
    );
  }

  job.editorialState = 'PUBLISHED';
  job.slugLocked = true; // Permanent immutable URL established on first publish
  job.editorConfirmed = true;
  job.duplicateOverride = duplicateOverride;
  if (!job.publishedAt) job.publishedAt = new Date();
  if (!job.verifiedAt) job.verifiedAt = new Date();
  job.scheduledAt = null;
  job.manualExpiredAt = null;
  job.archivedAt = null;
  job.version += 1;
  job.updatedBy = req.user!.id as never;

  await job.save();

  await recordAuditLog({
    req,
    action: 'JOB_PUBLISH',
    entityType: 'job',
    entityId: String(job._id),
    summary: `Published job "${job.title}" at /jobs/${job.slug}`,
  });

  const shareUrl = `${env.PUBLIC_SITE_URL}/jobs/${job.slug}`;
  sendSuccess(res, {
    job: serializeJobDetail(job, new Date(), true),
    shareUrl,
  });
});

export const scheduleJob = asyncHandler(async (req: Request, res: Response) => {
  const job = await Job.findById(req.params.id);
  if (!job) throw new NotFoundError('Job not found.');

  const scheduledAtRaw = req.body?.scheduledAt;
  if (!scheduledAtRaw) throw new BadRequestError('Schedule date/time is required.');
  const scheduledAt = new Date(scheduledAtRaw);
  if (Number.isNaN(scheduledAt.getTime()) || scheduledAt.getTime() <= Date.now()) {
    throw new BadRequestError('Schedule time must be in the future.');
  }

  job.editorialState = 'SCHEDULED';
  job.scheduledAt = scheduledAt;
  job.slugLocked = true;
  job.version += 1;
  job.updatedBy = req.user!.id as never;
  await job.save();

  await recordAuditLog({
    req,
    action: 'JOB_SCHEDULE',
    entityType: 'job',
    entityId: String(job._id),
    summary: `Scheduled job "${job.title}" for ${scheduledAt.toISOString()}`,
  });

  sendSuccess(res, serializeJobDetail(job, new Date(), true));
});

export const cancelScheduleJob = asyncHandler(async (req: Request, res: Response) => {
  const job = await Job.findById(req.params.id);
  if (!job) throw new NotFoundError('Job not found.');

  job.editorialState = 'DRAFT';
  job.scheduledAt = null;
  job.version += 1;
  job.updatedBy = req.user!.id as never;
  await job.save();

  await recordAuditLog({
    req,
    action: 'JOB_CANCEL_SCHEDULE',
    entityType: 'job',
    entityId: String(job._id),
    summary: `Cancelled schedule for job "${job.title}" (reverted to DRAFT)`,
  });

  sendSuccess(res, serializeJobDetail(job, new Date(), true));
});

export const expireJob = asyncHandler(async (req: Request, res: Response) => {
  const job = await Job.findById(req.params.id);
  if (!job) throw new NotFoundError('Job not found.');

  const archiveImmediately = Boolean(req.body?.archive);
  const now = new Date();
  job.manualExpiredAt = job.manualExpiredAt ?? now;
  if (archiveImmediately) {
    job.archivedAt = now;
  }
  job.version += 1;
  job.updatedBy = req.user!.id as never;
  await job.save();

  await recordAuditLog({
    req,
    action: archiveImmediately ? 'JOB_ARCHIVE' : 'JOB_EXPIRE',
    entityType: 'job',
    entityId: String(job._id),
    summary: `${archiveImmediately ? 'Archived' : 'Manually expired'} job "${job.title}"`,
  });

  sendSuccess(res, serializeJobDetail(job, now, true));
});

export const reopenJob = asyncHandler(async (req: Request, res: Response) => {
  const job = await Job.findById(req.params.id);
  if (!job) throw new NotFoundError('Job not found.');

  const newDeadlineInput = req.body?.deadlineInput as string | undefined;
  const newDeadlineMode = req.body?.deadlineMode as
    | 'SPECIFIC_DATE'
    | 'OPEN_UNTIL_FILLED'
    | 'NOT_DISCLOSED'
    | undefined;

  if (newDeadlineMode) job.deadlineMode = newDeadlineMode;
  if (job.deadlineMode === 'SPECIFIC_DATE' && newDeadlineInput) {
    const parsed = parseDeadlineInput(newDeadlineInput);
    job.deadlineAt = parsed.deadlineAt;
    job.deadlineDateOnly = parsed.dateOnly;
  } else if (newDeadlineMode && newDeadlineMode !== 'SPECIFIC_DATE') {
    job.deadlineAt = null;
  }

  job.manualExpiredAt = null;
  job.archivedAt = null;
  job.editorialState = 'PUBLISHED';
  job.verifiedAt = new Date();
  job.version += 1;
  job.updatedBy = req.user!.id as never;
  await job.save();

  await recordAuditLog({
    req,
    action: 'JOB_REOPEN',
    entityType: 'job',
    entityId: String(job._id),
    summary: `Reopened/extended job "${job.title}"`,
  });

  sendSuccess(res, serializeJobDetail(job, new Date(), true));
});

export const withdrawJob = asyncHandler(async (req: Request, res: Response) => {
  const job = await Job.findById(req.params.id);
  if (!job) throw new NotFoundError('Job not found.');

  job.editorialState = 'WITHDRAWN';
  job.archivedAt = new Date();
  job.version += 1;
  job.updatedBy = req.user!.id as never;
  await job.save();

  await recordAuditLog({
    req,
    action: 'JOB_WITHDRAW',
    entityType: 'job',
    entityId: String(job._id),
    summary: `Withdrew job "${job.title}"`,
  });

  sendSuccess(res, serializeJobDetail(job, new Date(), true));
});

export const deleteJob = asyncHandler(async (req: Request, res: Response) => {
  const job = await Job.findById(req.params.id);
  if (!job) throw new NotFoundError('Job not found.');

  const assetIds = [
    ...(job.featuredImage?.assetId ? [String(job.featuredImage.assetId)] : []),
    ...(job.galleryImages ?? []).map((g) => (g.assetId ? String(g.assetId) : '')).filter(Boolean),
  ];

  await updateAssetRefs(assetIds, []);
  const { Bookmark } = await import('../models/Bookmark.js');
  await Bookmark.deleteMany({ targetType: 'job', targetId: job._id });
  await Job.deleteOne({ _id: job._id });

  await recordAuditLog({
    req,
    action: 'JOB_DELETE',
    entityType: 'job',
    entityId: String(job._id),
    summary: `Permanently deleted job "${job.title}" (${job.companyNameSnapshot})`,
    metadata: { slug: job.slug, previousState: job.editorialState },
  });

  sendSuccess(res, { deleted: true, id: String(job._id) });
});
