import type { Request, Response } from 'express';
import {
  AnalyticsEvent,
  AuditLog,
  Company,
  DEFAULT_SITE_SETTINGS,
  Job,
  Report,
  Resource,
  SiteSettings,
} from '../models/index.js';
import { computeJobLifecycle } from '../services/lifecycle.js';
import { recordAuditLog } from '../services/audit.js';
import { getISTDateOffsetKey } from '../utils/dates.js';
import { NotFoundError } from '../utils/errors.js';
import { asyncHandler, sendSuccess } from '../utils/response.js';

export const getDashboardStats = asyncHandler(async (_req: Request, res: Response) => {
  const now = new Date();
  const [allJobs, resourceCounts, openReports, companyCount, recentAudit] = await Promise.all([
    Job.find({})
      .select('title companyNameSnapshot slug editorialState deadlineMode deadlineAt manualExpiredAt archivedAt updatedAt publishedAt stats')
      .sort({ updatedAt: -1 })
      .lean(),
    Resource.aggregate([{ $group: { _id: '$editorialState', count: { $sum: 1 } } }]),
    Report.countDocuments({ status: 'OPEN' }),
    Company.countDocuments({}),
    AuditLog.find({}).sort({ createdAt: -1 }).limit(12).lean(),
  ]);

  let drafts = 0;
  let scheduled = 0;
  let publishedActive = 0;
  let closingSoon = 0;
  let expired = 0;
  let archived = 0;
  let totalViews = 0;
  let totalApplyClicks = 0;

  for (const j of allJobs) {
    totalViews += j.stats?.views ?? 0;
    totalApplyClicks += j.stats?.applyClicks ?? 0;

    if (j.editorialState === 'DRAFT') {
      drafts++;
      continue;
    }
    if (j.editorialState === 'SCHEDULED') {
      scheduled++;
      continue;
    }
    if (j.editorialState === 'WITHDRAWN') {
      archived++;
      continue;
    }

    const lc = computeJobLifecycle(
      {
        editorialState: j.editorialState,
        deadlineMode: j.deadlineMode,
        deadlineAt: j.deadlineAt,
        manualExpiredAt: j.manualExpiredAt,
        archivedAt: j.archivedAt,
      },
      now
    );

    if (lc.status === 'CLOSING_SOON') {
      publishedActive++;
      closingSoon++;
    } else if (lc.status === 'ACTIVE') {
      publishedActive++;
    } else if (lc.status === 'EXPIRED') {
      expired++;
    } else {
      archived++;
    }
  }

  const resCountMap = new Map<string, number>(resourceCounts.map((r) => [String(r._id), r.count]));

  sendSuccess(res, {
    jobs: {
      total: allJobs.length,
      drafts,
      scheduled,
      active: publishedActive,
      closingSoon,
      expired,
      archived,
    },
    resources: {
      published: resCountMap.get('PUBLISHED') ?? 0,
      drafts: resCountMap.get('DRAFT') ?? 0,
      total: Array.from(resCountMap.values()).reduce((a, b) => a + b, 0),
    },
    companies: companyCount,
    openReports,
    totals: {
      jobViews: totalViews,
      applyClicks: totalApplyClicks,
    },
    recentJobs: allJobs.slice(0, 6).map((j) => ({
      id: String(j._id),
      title: j.title,
      companyName: j.companyNameSnapshot,
      slug: j.slug,
      editorialState: j.editorialState,
      lifecycleStatus: computeJobLifecycle(
        {
          editorialState: j.editorialState,
          deadlineMode: j.deadlineMode,
          deadlineAt: j.deadlineAt,
          manualExpiredAt: j.manualExpiredAt,
          archivedAt: j.archivedAt,
        },
        now
      ).status,
      updatedAt: j.updatedAt,
      views: j.stats?.views ?? 0,
      applyClicks: j.stats?.applyClicks ?? 0,
    })),
    recentActivity: recentAudit.map((a) => ({
      id: String(a._id),
      actorName: a.actorName,
      action: a.action,
      entityType: a.entityType,
      summary: a.summary,
      createdAt: a.createdAt,
    })),
  });
});

export const listReports = asyncHandler(async (req: Request, res: Response) => {
  const status = String(req.query.status ?? '').toUpperCase();
  const filter = ['OPEN', 'RESOLVED', 'DISMISSED'].includes(status) ? { status } : {};

  const reports = await Report.find(filter).sort({ createdAt: -1 }).limit(100).lean();
  sendSuccess(
    res,
    reports.map((r) => ({
      id: String(r._id),
      jobId: r.jobId ? String(r.jobId) : null,
      jobSlug: r.jobSlug || '',
      reason: r.reason,
      message: r.message,
      contactEmail: r.contactEmail || '',
      status: r.status,
      resolutionNote: r.resolutionNote || '',
      resolvedAt: r.resolvedAt ?? null,
      createdAt: r.createdAt,
    }))
  );
});

export const updateReport = asyncHandler(async (req: Request, res: Response) => {
  const report = await Report.findById(req.params.id);
  if (!report) throw new NotFoundError('Report not found.');

  const { status, resolutionNote } = req.body as {
    status: 'OPEN' | 'RESOLVED' | 'DISMISSED';
    resolutionNote?: string;
  };
  report.status = status;
  report.resolutionNote = resolutionNote || '';
  if (status !== 'OPEN') {
    report.resolvedAt = new Date();
    report.resolvedBy = req.user!.id as never;
  }
  await report.save();

  await recordAuditLog({
    req,
    action: 'REPORT_UPDATE',
    entityType: 'report',
    entityId: String(report._id),
    summary: `Marked report as ${status}`,
  });

  sendSuccess(res, {
    id: String(report._id),
    status: report.status,
    resolutionNote: report.resolutionNote,
    resolvedAt: report.resolvedAt,
  });
});

export const getAnalyticsSummary = asyncHandler(async (req: Request, res: Response) => {
  const days = Math.min(90, Math.max(7, Number.parseInt(String(req.query.days ?? '30'), 10) || 30));
  const startDayKey = getISTDateOffsetKey(new Date(), -days);

  const [eventCounts, topSources, topSkills, topJobs, topResources, editorActivity] = await Promise.all([
    AnalyticsEvent.aggregate([
      { $match: { dayKey: { $gte: startDayKey } } },
      { $group: { _id: '$eventType', count: { $sum: 1 } } },
    ]),
    AnalyticsEvent.aggregate([
      { $match: { dayKey: { $gte: startDayKey }, source: { $exists: true, $ne: null } } },
      { $group: { _id: '$source', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]),
    AnalyticsEvent.aggregate([
      { $match: { dayKey: { $gte: startDayKey }, skill: { $exists: true, $ne: null } } },
      { $group: { _id: '$skill', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]),
    Job.find({ editorialState: 'PUBLISHED' })
      .select('title companyNameSnapshot slug stats')
      .sort({ 'stats.applyClicks': -1, 'stats.views': -1 })
      .limit(8)
      .lean(),
    Resource.find({ editorialState: 'PUBLISHED' })
      .select('title slug category stats')
      .sort({ 'stats.downloads': -1, 'stats.views': -1 })
      .limit(8)
      .lean(),
    AuditLog.aggregate([
      { $match: { action: { $in: ['JOB_PUBLISH', 'RESOURCE_PUBLISH'] } } },
      { $group: { _id: { actorName: '$actorName', action: '$action' }, count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 15 },
    ]),
  ]);

  const counts = Object.fromEntries(eventCounts.map((e) => [String(e._id), e.count]));

  sendSuccess(res, {
    rangeDays: days,
    note: 'Counts are aggregate estimates (clicks are not confirmed employer applications or completed downloads).',
    events: {
      applyClicks: counts.job_apply_click ?? 0,
      downloadClicks: counts.resource_download_click ?? 0,
      searchQueries: counts.search_query ?? 0,
      preparePopupOpens: counts.prepare_popup_open ?? 0,
      preparePopupContinues: counts.prepare_popup_continue ?? 0,
    },
    topSources: topSources.map((s) => ({ source: String(s._id), count: s.count })),
    topSkills: topSkills.map((s) => ({ skill: String(s._id), count: s.count })),
    topJobs: topJobs.map((j) => ({
      id: String(j._id),
      title: j.title,
      companyName: j.companyNameSnapshot,
      slug: j.slug,
      views: j.stats?.views ?? 0,
      applyClicks: j.stats?.applyClicks ?? 0,
    })),
    topResources: topResources.map((r) => ({
      id: String(r._id),
      title: r.title,
      slug: r.slug,
      category: r.category,
      views: r.stats?.views ?? 0,
      downloads: r.stats?.downloads ?? 0,
    })),
    editorActivity: editorActivity.map((e) => ({
      actorName: e._id.actorName,
      action: e._id.action,
      count: e.count,
    })),
  });
});

export const getAdminSettings = asyncHandler(async (_req: Request, res: Response) => {
  const settings = await SiteSettings.findOne({ key: 'default' }).lean();
  sendSuccess(res, settings ?? DEFAULT_SITE_SETTINGS);
});

export const updateAdminSettings = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body;
  const updated = await SiteSettings.findOneAndUpdate(
    { key: 'default' },
    {
      $set: {
        ...(body.siteName !== undefined ? { siteName: body.siteName } : {}),
        ...(body.contactEmail !== undefined ? { contactEmail: body.contactEmail } : {}),
        ...(body.socialLinks !== undefined
          ? {
              socialLinks: {
                youtube: body.socialLinks.youtube || '',
                instagram: body.socialLinks.instagram || '',
                whatsapp: body.socialLinks.whatsapp || '',
                telegram: body.socialLinks.telegram || '',
              },
            }
          : {}),
        ...(body.jobCategories !== undefined ? { jobCategories: body.jobCategories } : {}),
        ...(body.popularSkills !== undefined ? { popularSkills: body.popularSkills } : {}),
        ...(body.defaultDeadlineMode !== undefined
          ? { defaultDeadlineMode: body.defaultDeadlineMode }
          : {}),
        ...(body.adsEnabled !== undefined ? { adsEnabled: body.adsEnabled } : {}),
        ...(body.adsenseClientId !== undefined ? { adsenseClientId: body.adsenseClientId } : {}),
      },
    },
    { upsert: true, new: true }
  ).lean();

  await recordAuditLog({
    req,
    action: 'SETTINGS_UPDATE',
    entityType: 'settings',
    entityId: 'default',
    summary: 'Updated site settings',
  });

  sendSuccess(res, updated);
});

export const listAuditLogs = asyncHandler(async (_req: Request, res: Response) => {
  const logs = await AuditLog.find({}).sort({ createdAt: -1 }).limit(100).lean();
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
      createdAt: l.createdAt,
    }))
  );
});
