import type { Request, Response } from 'express';
import type { FilterQuery } from 'mongoose';
import path from 'node:path';
import { Asset, Job, Resource, type IJob, type IResource } from '../models/index.js';
import { escapeRegex, normalizeTag } from '../services/slug.js';
import { getStorageService, LocalDemoStorageService } from '../services/storage/index.js';
import { recordAnalyticsEvent } from '../services/analytics.js';
import { serializeJobCard, serializeResourceCard, serializeResourceDetail } from '../services/serializers.js';
import { NotFoundError } from '../utils/errors.js';
import { asyncHandler, buildPagination, sendPaginated, sendSuccess } from '../utils/response.js';

export const listResources = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1);
  const limit = Math.min(30, Math.max(1, Number.parseInt(String(req.query.limit ?? '12'), 10) || 12));

  const query: FilterQuery<IResource> = { editorialState: 'PUBLISHED' };
  const andClauses: FilterQuery<IResource>[] = [];

  const q = String(req.query.q ?? '').trim();
  if (q) {
    const safeRegex = new RegExp(escapeRegex(q), 'i');
    andClauses.push({
      $or: [
        { title: safeRegex },
        { excerpt: safeRegex },
        { tags: safeRegex },
        { topic: safeRegex },
      ],
    });
  }

  const category = String(req.query.category ?? '').trim().toLowerCase();
  if (category && category !== 'all') {
    andClauses.push({ category });
  }

  const skill = String(req.query.skill ?? '').trim();
  if (skill) {
    andClauses.push({ tags: normalizeTag(skill) });
  }

  const topic = String(req.query.topic ?? '').trim();
  if (topic) {
    andClauses.push({ topic: new RegExp(escapeRegex(topic), 'i') });
  }

  const level = String(req.query.level ?? '').trim().toLowerCase();
  if (['beginner', 'intermediate', 'advanced'].includes(level)) {
    andClauses.push({ level });
  }

  const format = String(req.query.format ?? '').trim().toUpperCase();
  if (['ARTICLE', 'PDF', 'LINK', 'COMBINED'].includes(format)) {
    andClauses.push({ format });
  }

  if (andClauses.length > 0) {
    query.$and = andClauses;
  }

  const [total, items] = await Promise.all([
    Resource.countDocuments(query),
    Resource.find(query)
      .sort({ publishedAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  sendPaginated(
    res,
    (items as unknown as IResource[]).map(serializeResourceCard),
    buildPagination(page, limit, total)
  );
});

export const getResourceBySlug = asyncHandler(async (req: Request, res: Response) => {
  const slug = String(req.params.slug ?? '').trim().toLowerCase();
  const resource = await Resource.findOne({ slug, editorialState: 'PUBLISHED' });
  if (!resource) {
    throw new NotFoundError('Study resource not found.');
  }

  void Resource.updateOne({ _id: resource._id }, { $inc: { 'stats.views': 1 } }).catch(() => undefined);

  const now = new Date();
  const [relatedRaw, matchingJobsRaw] = await Promise.all([
    Resource.find({
      _id: { $ne: resource._id },
      editorialState: 'PUBLISHED',
      $or: [
        ...(resource.relatedResourceIds?.length ? [{ _id: { $in: resource.relatedResourceIds } }] : []),
        { category: resource.category },
        ...(resource.tags?.length ? [{ tags: { $in: resource.tags.slice(0, 5) } }] : []),
      ],
    })
      .sort({ publishedAt: -1 })
      .limit(4)
      .lean(),
    resource.tags?.length
      ? Job.find({
          editorialState: 'PUBLISHED',
          skills: { $in: resource.tags.slice(0, 8) },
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
          .sort({ publishedAt: -1 })
          .limit(4)
          .lean()
      : Promise.resolve([]),
  ]);

  sendSuccess(res, {
    resource: serializeResourceDetail(resource, false),
    relatedResources: (relatedRaw as unknown as IResource[]).map(serializeResourceCard),
    matchingJobs: (matchingJobsRaw as unknown as IJob[]).map((j) => serializeJobCard(j, now)),
  });
});

export const downloadResourcePdf = asyncHandler(async (req: Request, res: Response) => {
  const slug = String(req.params.slug ?? '').trim().toLowerCase();
  const isPreview = req.query.preview === '1';

  const resource = await Resource.findOne({ slug, editorialState: 'PUBLISHED' }).lean();
  if (!resource || !resource.pdfAssetId) {
    throw new NotFoundError('PDF attachment not found for this resource.');
  }

  const asset = await Asset.findById(resource.pdfAssetId).lean();
  if (!asset) {
    throw new NotFoundError('PDF file could not be located.');
  }

  // Record download click non-blocking (skip for inline preview)
  if (!isPreview) {
    void Resource.updateOne({ _id: resource._id }, { $inc: { 'stats.downloads': 1 } }).catch(() => undefined);
    void recordAnalyticsEvent({
      eventType: 'resource_download_click',
      targetType: 'resource',
      targetId: String(resource._id),
      targetSlug: resource.slug,
      source: req.header('referer'),
    });
  }

  if (asset.provider === 'local-demo') {
    const filePath = LocalDemoStorageService.resolveSafePath(asset.storageKey);
    if (!filePath) throw new NotFoundError('File not found.');
    const safeName = (resource.pdfFileName || `${resource.slug}.pdf`).replace(/[^a-zA-Z0-9._-]/g, '_');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      isPreview ? `inline; filename="${safeName}"` : `attachment; filename="${safeName}"`
    );
    res.sendFile(path.resolve(filePath));
    return;
  }

  const storage = getStorageService();
  // Ground-truth deliveryType: Cloudinary's returned secureUrl always reflects whether the file
  // lives under /authenticated/ or /upload/, protecting legacy records created before deliveryType existed.
  const deliveryType: 'upload' | 'authenticated' = asset.secureUrl?.includes('/authenticated/')
    ? 'authenticated'
    : asset.secureUrl?.includes('/upload/')
      ? 'upload'
      : asset.deliveryType === 'authenticated' || asset.deliveryType === 'upload'
        ? asset.deliveryType
        : asset.visibility === 'private'
          ? 'authenticated'
          : 'upload';

  const deliveryUrl = storage.getDeliveryUrl({
    providerPublicId: asset.providerPublicId,
    resourceType: asset.resourceType,
    format: asset.format,
    visibility: asset.visibility,
    deliveryType,
    download: !isPreview,
    fileName: resource.pdfFileName || `${resource.slug}.pdf`,
  });

  res.setHeader('Cache-Control', 'no-store');
  res.redirect(302, deliveryUrl);
});
