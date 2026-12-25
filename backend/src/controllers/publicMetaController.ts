import type { Request, Response } from 'express';
import {
  DEFAULT_LEGAL_PAGES,
  DEFAULT_SITE_SETTINGS,
  Job,
  LEGAL_PAGE_SLUGS,
  LegalPage,
  Report,
  Resource,
  SiteSettings,
  type IJob,
  type IResource,
  type LegalPageSlug,
} from '../models/index.js';
import { renderMarkdownToSafeHtml } from '../services/sanitize.js';
import { isDatabaseConnected } from '../config/db.js';
import { env } from '../config/env.js';
import { escapeRegex } from '../services/slug.js';
import { recordAnalyticsEvent } from '../services/analytics.js';
import { serializeJobCard, serializeResourceCard } from '../services/serializers.js';
import { asyncHandler, sendCreated, sendSuccess } from '../utils/response.js';

export const healthCheck = (_req: Request, res: Response): void => {
  res.status(200).json({
    ok: true,
    status: 'healthy',
    database: isDatabaseConnected() ? 'connected' : 'disconnected',
    storage: env.hasCloudinary ? 'cloudinary' : env.isProduction ? 'unconfigured' : 'local-demo',
    demoMode: env.DEMO_MODE,
    time: new Date().toISOString(),
  });
};

export const getPublicSettings = asyncHandler(async (_req: Request, res: Response) => {
  const settings = await SiteSettings.findOne({ key: 'default' }).lean();
  const data = settings ?? DEFAULT_SITE_SETTINGS;

  sendSuccess(res, {
    siteName: data.siteName,
    contactEmail: data.contactEmail || '',
    socialLinks: {
      youtube: data.socialLinks?.youtube || '',
      instagram: data.socialLinks?.instagram || '',
      whatsapp: data.socialLinks?.whatsapp || '',
      telegram: data.socialLinks?.telegram || '',
    },
    jobCategories: data.jobCategories?.length ? data.jobCategories : DEFAULT_SITE_SETTINGS.jobCategories,
    popularSkills: data.popularSkills?.length ? data.popularSkills : DEFAULT_SITE_SETTINGS.popularSkills,
    adsEnabled: Boolean(data.adsEnabled && env.ADSENSE_ENABLED && (data.adsenseClientId || env.ADSENSE_CLIENT_ID)),
    adsenseClientId: data.adsEnabled && env.ADSENSE_ENABLED ? data.adsenseClientId || env.ADSENSE_CLIENT_ID : '',
    emailAlertsAvailable: env.EMAIL_ENABLED,
    demoMode: env.DEMO_MODE,
  });
});

export const getCategories = asyncHandler(async (_req: Request, res: Response) => {
  const settings = await SiteSettings.findOne({ key: 'default' }).lean();
  sendSuccess(res, {
    jobCategories: settings?.jobCategories ?? DEFAULT_SITE_SETTINGS.jobCategories,
    popularSkills: settings?.popularSkills ?? DEFAULT_SITE_SETTINGS.popularSkills,
    resourceCategories: [
      { slug: 'cheat-sheets', label: 'Cheat Sheets' },
      { slug: 'notes', label: 'Short Notes' },
      { slug: 'interview-prep', label: 'Interview Preparation' },
      { slug: 'roadmaps', label: 'Career Roadmaps' },
      { slug: 'free-learning', label: 'Free Learning Resources' },
    ],
    employmentTypes: ['full-time', 'internship', 'contract', 'part-time', 'other'],
    workModes: ['remote', 'hybrid', 'on-site'],
  });
});

export const globalSearch = asyncHandler(async (req: Request, res: Response) => {
  const q = String(req.query.q ?? '').trim();
  const now = new Date();
  if (!q) {
    sendSuccess(res, { query: '', jobs: [], resources: [] });
    return;
  }

  const safeRegex = new RegExp(escapeRegex(q), 'i');

  const [jobsRaw, resourcesRaw] = await Promise.all([
    Job.find({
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
        {
          $or: [
            { title: safeRegex },
            { companyNameSnapshot: safeRegex },
            { skills: safeRegex },
            { category: safeRegex },
          ],
        },
      ],
    })
      .sort({ publishedAt: -1 })
      .limit(12)
      .lean(),
    Resource.find({
      editorialState: 'PUBLISHED',
      $or: [
        { title: safeRegex },
        { excerpt: safeRegex },
        { tags: safeRegex },
        { topic: safeRegex },
      ],
    })
      .sort({ publishedAt: -1 })
      .limit(12)
      .lean(),
  ]);

  void recordAnalyticsEvent({
    eventType: 'search_query',
    targetType: 'search',
    skill: q.slice(0, 48),
    source: req.header('referer'),
  });

  sendSuccess(res, {
    query: q,
    jobs: (jobsRaw as unknown as IJob[]).map((j) => serializeJobCard(j, now)),
    resources: (resourcesRaw as unknown as IResource[]).map(serializeResourceCard),
  });
});

export const submitReport = asyncHandler(async (req: Request, res: Response) => {
  const { jobSlug, jobId, reason, message, contactEmail } = req.body as {
    jobSlug?: string;
    jobId?: string;
    reason: 'expired' | 'wrong_link' | 'incorrect_info' | 'suspicious' | 'other';
    message: string;
    contactEmail?: string;
  };

  let resolvedJobId = jobId;
  let resolvedSlug = jobSlug?.trim().toLowerCase();

  if (resolvedSlug && !resolvedJobId) {
    const job = await Job.findOne({ slug: resolvedSlug }).select('_id slug').lean();
    if (job) resolvedJobId = String(job._id);
  }

  const report = await Report.create({
    jobId: resolvedJobId || undefined,
    jobSlug: resolvedSlug || undefined,
    reason,
    message,
    contactEmail: contactEmail || undefined,
    status: 'OPEN',
  });

  sendCreated(res, {
    id: String(report._id),
    message: 'Thank you. Our editorial team will review your report shortly.',
  });
});

export const trackEvent = asyncHandler(async (req: Request, res: Response) => {
  const { eventType, targetSlug, source, medium, campaign, skill } = req.body as {
    eventType:
      | 'job_view'
      | 'resource_view'
      | 'search_query'
      | 'prepare_popup_open'
      | 'prepare_popup_continue';
    targetSlug?: string;
    source?: string;
    medium?: string;
    campaign?: string;
    skill?: string;
  };

  const targetType =
    eventType === 'search_query'
      ? 'search'
      : eventType.startsWith('resource_')
        ? 'resource'
        : 'job';

  void recordAnalyticsEvent({
    eventType,
    targetType,
    targetSlug,
    source: source ?? req.header('referer'),
    medium,
    campaign,
    skill,
  });

  sendSuccess(res, { recorded: true });
});

export const getSitemapData = asyncHandler(async (_req: Request, res: Response) => {
  const now = new Date();
  const [jobs, resources] = await Promise.all([
    Job.find({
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
    })
      .select('slug updatedAt publishedAt')
      .sort({ publishedAt: -1 })
      .limit(5000)
      .lean(),
    Resource.find({ editorialState: 'PUBLISHED' })
      .select('slug updatedAt publishedAt')
      .sort({ publishedAt: -1 })
      .limit(2000)
      .lean(),
  ]);

  sendSuccess(res, {
    jobs: jobs.map((j) => ({ slug: j.slug, lastModified: j.updatedAt || j.publishedAt })),
    resources: resources.map((r) => ({ slug: r.slug, lastModified: r.updatedAt || r.publishedAt })),
  });
});

export const getPublicLegalPage = asyncHandler(async (req: Request, res: Response) => {
  const slug = String(req.params.slug ?? '').toLowerCase() as LegalPageSlug;
  if (!LEGAL_PAGE_SLUGS.includes(slug)) {
    res.status(404).json({ ok: false, error: { code: 'NOT_FOUND', message: 'Legal page not found.' } });
    return;
  }

  const stored = await LegalPage.findOne({ slug }).lean();
  const fallback = DEFAULT_LEGAL_PAGES[slug];

  sendSuccess(res, {
    slug,
    title: stored?.title ?? fallback.title,
    bodyHtml: stored?.bodyHtml ?? renderMarkdownToSafeHtml(fallback.bodyMarkdown),
    isDraft: stored ? Boolean(stored.isDraft) : fallback.isDraft,
    updatedAt: stored?.updatedAt ?? null,
  });
});
