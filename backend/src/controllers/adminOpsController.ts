import type { Request, Response } from 'express';
import {
  AnalyticsEvent,
  AuditLog,
  Company,
  DEFAULT_ADS_CONFIG,
  DEFAULT_SITE_SETTINGS,
  Job,
  Report,
  Resource,
  SiteSettings,
  User,
} from '../models/index.js';
import { env } from '../config/env.js';
import { computeJobLifecycle } from '../services/lifecycle.js';
import { recordAuditLog } from '../services/audit.js';
import { getISTDateOffsetKey } from '../utils/dates.js';
import { NotFoundError } from '../utils/errors.js';
import { asyncHandler, sendSuccess } from '../utils/response.js';

export const getDashboardStats = asyncHandler(async (_req: Request, res: Response) => {
  const now = new Date();
  const [allJobs, resourceCounts, openReports, companyCount] = await Promise.all([
    Job.find({})
      .select('title companyNameSnapshot slug editorialState deadlineMode deadlineAt manualExpiredAt archivedAt updatedAt publishedAt stats')
      .sort({ updatedAt: -1 })
      .lean(),
    Resource.aggregate([{ $group: { _id: '$editorialState', count: { $sum: 1 } } }]),
    Report.countDocuments({ status: 'OPEN' }),
    Company.countDocuments({}),
  ]);
  const recentAudit =
    _req.user?.role === 'OWNER'
      ? await AuditLog.find({}).sort({ createdAt: -1 }).limit(12).lean()
      : [];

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
  const period = String(req.query.period ?? '').toLowerCase();
  let days = Number.parseInt(String(req.query.days ?? ''), 10);
  if (period === 'daily') days = 1;
  else if (period === 'weekly') days = 7;
  else if (period === 'monthly') days = 30;
  else if (Number.isNaN(days)) days = 30;
  days = Math.min(90, Math.max(1, days));

  const startDayKey = getISTDateOffsetKey(new Date(), -(days - 1));

  const [
    eventCounts,
    dailySeries,
    topSources,
    topSkills,
    topJobs,
    topCompanies,
    topResources,
    editorActivity,
    jobViewTotals,
    resourceViewTotals,
    registeredUsers,
  ] = await Promise.all([
    AnalyticsEvent.aggregate([
      { $match: { dayKey: { $gte: startDayKey } } },
      { $group: { _id: '$eventType', count: { $sum: 1 } } },
    ]),
    AnalyticsEvent.aggregate([
      { $match: { dayKey: { $gte: startDayKey } } },
      {
        $group: {
          _id: { dayKey: '$dayKey', eventType: '$eventType' },
          count: { $sum: 1 },
        },
      },
      { $sort: { '_id.dayKey': 1 } },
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
    Job.aggregate([
      { $match: { editorialState: 'PUBLISHED' } },
      {
        $group: {
          _id: '$companyNameSnapshot',
          jobsCount: { $sum: 1 },
          totalViews: { $sum: '$stats.views' },
          totalApplyClicks: { $sum: '$stats.applyClicks' },
        },
      },
      { $sort: { totalApplyClicks: -1, totalViews: -1 } },
      { $limit: 8 },
    ]),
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
    Job.aggregate([
      { $group: { _id: null, views: { $sum: '$stats.views' }, applyClicks: { $sum: '$stats.applyClicks' } } },
    ]),
    Resource.aggregate([
      { $group: { _id: null, views: { $sum: '$stats.views' }, downloads: { $sum: '$stats.downloads' } } },
    ]),
    User.countDocuments({ role: 'USER' }),
  ]);

  const counts = Object.fromEntries(eventCounts.map((e) => [String(e._id), e.count]));
  const bucketMap = new Map<
    string,
    { dayKey: string; pageViews: number; applyClicks: number; downloadClicks: number; searches: number }
  >();
  for (const row of dailySeries) {
    const dk = String(row._id.dayKey);
    const et = String(row._id.eventType);
    const entry = bucketMap.get(dk) ?? {
      dayKey: dk,
      pageViews: 0,
      applyClicks: 0,
      downloadClicks: 0,
      searches: 0,
    };
    if (et === 'job_view' || et === 'resource_view') entry.pageViews += row.count;
    if (et === 'job_apply_click') entry.applyClicks += row.count;
    if (et === 'resource_download_click') entry.downloadClicks += row.count;
    if (et === 'search_query') entry.searches += row.count;
    bucketMap.set(dk, entry);
  }

  sendSuccess(res, {
    rangeDays: days,
    period: period || (days === 1 ? 'daily' : days === 7 ? 'weekly' : 'monthly'),
    note: 'Counts are aggregate estimates (clicks are not confirmed employer applications or completed downloads).',
    totals: {
      jobViews: jobViewTotals[0]?.views ?? 0,
      resourceViews: resourceViewTotals[0]?.views ?? 0,
      totalPageViews: (jobViewTotals[0]?.views ?? 0) + (resourceViewTotals[0]?.views ?? 0),
      totalApplyClicks: jobViewTotals[0]?.applyClicks ?? 0,
      totalDownloads: resourceViewTotals[0]?.downloads ?? 0,
      registeredUsers,
    },
    events: {
      jobViews: counts.job_view ?? 0,
      resourceViews: counts.resource_view ?? 0,
      applyClicks: counts.job_apply_click ?? 0,
      downloadClicks: counts.resource_download_click ?? 0,
      searchQueries: counts.search_query ?? 0,
      preparePopupOpens: counts.prepare_popup_open ?? 0,
      preparePopupContinues: counts.prepare_popup_continue ?? 0,
    },
    series: Array.from(bucketMap.values()).sort((a, b) => a.dayKey.localeCompare(b.dayKey)),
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
    topCompanies: topCompanies.map((c) => ({
      name: String(c._id || 'Unknown'),
      jobsCount: c.jobsCount,
      views: c.totalViews,
      applyClicks: c.totalApplyClicks,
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

export const getAdsConfig = asyncHandler(async (_req: Request, res: Response) => {
  const settings = await SiteSettings.findOne({ key: 'default' }).lean();
  const cfg = settings?.adsConfig ?? DEFAULT_ADS_CONFIG;
  sendSuccess(res, {
    enabled: Boolean(cfg.enabled ?? settings?.adsEnabled ?? false),
    publisherId: cfg.publisherId || settings?.adsenseClientId || '',
    unitIds: {
      jobListInline: cfg.unitIds?.jobListInline || '',
      jobDetailMid: cfg.unitIds?.jobDetailMid || '',
      jobDetailBottom: cfg.unitIds?.jobDetailBottom || '',
      resourceDetailInline: cfg.unitIds?.resourceDetailInline || '',
      sidebarBanner: cfg.unitIds?.sidebarBanner || '',
    },
    placements: {
      jobListInline: Boolean(cfg.placements?.jobListInline),
      jobDetailMid: Boolean(cfg.placements?.jobDetailMid),
      jobDetailBottom: Boolean(cfg.placements?.jobDetailBottom),
      resourceDetailInline: Boolean(cfg.placements?.resourceDetailInline),
      sidebarBanner: Boolean(cfg.placements?.sidebarBanner),
    },
    serverEnvEnabled: env.ADSENSE_ENABLED,
    reportingConnected: false,
    note: 'AdSense account ownership, banking, and payout settings remain exclusively in Google AdSense outside this dashboard. Revenue reporting requires linking the AdSense Management API.',
    updatedAt: cfg.updatedAt ?? settings?.updatedAt ?? null,
  });
});

export const updateAdsConfig = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as {
    enabled: boolean;
    publisherId: string;
    unitIds?: Record<string, string>;
    placements?: Record<string, boolean>;
  };

  const before = await SiteSettings.findOne({ key: 'default' }).select('adsConfig adsEnabled adsenseClientId').lean();

  const updated = await SiteSettings.findOneAndUpdate(
    { key: 'default' },
    {
      $set: {
        adsEnabled: body.enabled,
        adsenseClientId: body.publisherId || '',
        adsConfig: {
          enabled: body.enabled,
          publisherId: body.publisherId || '',
          unitIds: {
            jobListInline: body.unitIds?.jobListInline || '',
            jobDetailMid: body.unitIds?.jobDetailMid || '',
            jobDetailBottom: body.unitIds?.jobDetailBottom || '',
            resourceDetailInline: body.unitIds?.resourceDetailInline || '',
            sidebarBanner: body.unitIds?.sidebarBanner || '',
          },
          placements: {
            jobListInline: Boolean(body.placements?.jobListInline),
            jobDetailMid: Boolean(body.placements?.jobDetailMid),
            jobDetailBottom: Boolean(body.placements?.jobDetailBottom),
            resourceDetailInline: Boolean(body.placements?.resourceDetailInline),
            sidebarBanner: Boolean(body.placements?.sidebarBanner),
          },
          reportingConnected: false,
          updatedAt: new Date(),
        },
      },
    },
    { upsert: true, new: true }
  ).lean();

  await recordAuditLog({
    req,
    action: 'ADS_CONFIG_UPDATE',
    entityType: 'ads',
    entityId: 'default',
    summary: `Updated advertisement configuration (enabled: ${body.enabled})`,
    metadata: {
      previousEnabled: before?.adsConfig?.enabled ?? before?.adsEnabled ?? false,
      newEnabled: body.enabled,
      placements: body.placements ?? {},
      publisherIdSet: Boolean(body.publisherId),
    },
  });

  sendSuccess(res, updated?.adsConfig ?? DEFAULT_ADS_CONFIG);
});

export const getAdminSettings = asyncHandler(async (_req: Request, res: Response) => {
  const settings = await SiteSettings.findOne({ key: 'default' }).lean();
  sendSuccess(res, settings ?? DEFAULT_SITE_SETTINGS);
});

export const updateAdminSettings = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body;
  const changedFields: string[] = [];
  if (body.siteName !== undefined) changedFields.push('siteName');
  if (body.tagline !== undefined) changedFields.push('tagline');
  if (body.contactEmail !== undefined) changedFields.push('contactEmail');
  if (body.socialLinks !== undefined) changedFields.push('socialLinks');
  if (body.jobCategories !== undefined) changedFields.push('jobCategories');
  if (body.popularSkills !== undefined) changedFields.push('popularSkills');
  if (body.defaultDeadlineMode !== undefined) changedFields.push('defaultDeadlineMode');

  const updated = await SiteSettings.findOneAndUpdate(
    { key: 'default' },
    {
      $set: {
        ...(body.siteName !== undefined ? { siteName: body.siteName } : {}),
        ...(body.tagline !== undefined ? { tagline: body.tagline } : {}),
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
    action: body.socialLinks !== undefined && changedFields.length === 1 ? 'SOCIAL_LINKS_UPDATE' : 'SETTINGS_UPDATE',
    entityType: 'settings',
    entityId: 'default',
    summary: `Owner updated site settings (${changedFields.join(', ') || 'settings'})`,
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
