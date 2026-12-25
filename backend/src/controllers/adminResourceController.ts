import type { Request, Response } from 'express';
import type { FilterQuery } from 'mongoose';
import { Asset, Resource, type IResource } from '../models/index.js';
import { buildResourceSlug, escapeRegex, generateShortId, normalizeTags, slugify } from '../services/slug.js';
import { renderMarkdownToSafeHtml } from '../services/sanitize.js';
import { serializeResourceDetail } from '../services/serializers.js';
import { recordAuditLog } from '../services/audit.js';
import { BadRequestError, ConflictError, NotFoundError, ValidationError } from '../utils/errors.js';
import { asyncHandler, buildPagination, sendCreated, sendPaginated, sendSuccess } from '../utils/response.js';

async function uniqueResourceSlug(title: string, suggested?: string): Promise<string> {
  const base = suggested?.trim() ? slugify(suggested, 72) : buildResourceSlug(title);
  const exists = await Resource.findOne({ slug: base }).lean();
  if (!exists) return base;
  return buildResourceSlug(title, generateShortId(5));
}

async function syncResourcePdfVisibility(pdfAssetId: string | null | undefined, isPublic: boolean) {
  if (!pdfAssetId) return;
  // IMPORTANT: Update visibility metadata ONLY — do NOT corrupt deliveryType!
  // Cloudinary assets keep their real upload/authenticated deliveryType, and publicResourceController
  // signs delivery URLs strictly using deliveryType once editorialState === 'PUBLISHED'.
  await Asset.updateOne(
    { _id: pdfAssetId },
    { $set: { visibility: isPublic ? 'public' : 'private' } }
  ).catch(() => undefined);
}

export const listAdminResources = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(String(req.query.limit ?? '20'), 10) || 20));
  const query: FilterQuery<IResource> = {};

  const state = String(req.query.state ?? '').toUpperCase();
  if (['DRAFT', 'SCHEDULED', 'PUBLISHED', 'WITHDRAWN'].includes(state)) {
    query.editorialState = state;
  }

  const category = String(req.query.category ?? '').trim().toLowerCase();
  if (category && category !== 'all') {
    query.category = category;
  }

  const q = String(req.query.q ?? '').trim();
  if (q) {
    const safeRegex = new RegExp(escapeRegex(q), 'i');
    query.$or = [{ title: safeRegex }, { tags: safeRegex }, { topic: safeRegex }];
  }

  const [total, items] = await Promise.all([
    Resource.countDocuments(query),
    Resource.find(query)
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  sendPaginated(
    res,
    (items as unknown as IResource[]).map((r) => serializeResourceDetail(r, true)),
    buildPagination(page, limit, total)
  );
});

export const getAdminResource = asyncHandler(async (req: Request, res: Response) => {
  const resource = await Resource.findById(req.params.id);
  if (!resource) throw new NotFoundError('Study resource not found.');
  sendSuccess(res, serializeResourceDetail(resource, true));
});

export const createResource = asyncHandler(async (req: Request, res: Response) => {
  const data = req.body;
  const slug = await uniqueResourceSlug(data.title, data.suggestedSlug);
  const bodyHtml = renderMarkdownToSafeHtml(data.bodyMarkdown);

  let thumbnailUrl = data.thumbnailUrl || '';
  if (data.thumbnailAssetId) {
    const thumb = await Asset.findById(data.thumbnailAssetId);
    if (thumb) {
      thumbnailUrl = thumb.secureUrl;
      thumb.referenceCount += 1;
      await thumb.save();
    }
  }

  let pdfBytes: number | undefined = data.pdfBytes;
  let pdfUrl: string | undefined;
  let pdfPublicId: string | undefined;
  let pdfResourceType: 'raw' | 'image' | undefined;
  if (data.pdfAssetId) {
    const pdf = await Asset.findById(data.pdfAssetId);
    if (pdf) {
      pdfBytes = pdf.bytes;
      pdfUrl = pdf.secureUrl;
      pdfPublicId = pdf.providerPublicId;
      pdfResourceType = pdf.resourceType;
      pdf.referenceCount += 1;
      await pdf.save();
    }
  }

  const resource = await Resource.create({
    slug,
    title: data.title,
    category: data.category,
    excerpt: data.excerpt || data.title,
    bodyMarkdown: data.bodyMarkdown || '',
    bodyHtml,
    tags: normalizeTags(data.tags),
    topic: data.topic || undefined,
    level: data.level,
    format: data.format,
    thumbnailAssetId: data.thumbnailAssetId || undefined,
    thumbnailUrl,
    pdfAssetId: data.pdfAssetId || undefined,
    pdfUrl,
    pdfPublicId,
    pdfResourceType,
    pdfBytes,
    pdfFileName: data.pdfFileName || undefined,
    externalLinks: data.externalLinks ?? [],
    authorName: data.authorName || req.user!.displayName,
    sourceNote: data.sourceNote || undefined,
    licenseNote: data.licenseNote || undefined,
    relatedResourceIds: data.relatedResourceIds ?? [],
    seo: data.seo ?? {},
    editorialState: 'DRAFT',
    createdBy: req.user!.id,
    updatedBy: req.user!.id,
    version: 1,
  });

  await recordAuditLog({
    req,
    action: 'RESOURCE_CREATE_DRAFT',
    entityType: 'resource',
    entityId: String(resource._id),
    summary: `Created resource draft "${resource.title}"`,
  });

  sendCreated(res, serializeResourceDetail(resource, true));
});

export const updateResource = asyncHandler(async (req: Request, res: Response) => {
  const resource = await Resource.findById(req.params.id);
  if (!resource) throw new NotFoundError('Study resource not found.');

  const data = req.body;
  if (data.version && data.version !== resource.version) {
    throw new ConflictError(
      'This resource was updated by another editor. Please reload first.',
      { currentVersion: resource.version }
    );
  }

  const oldPdfId = resource.pdfAssetId ? String(resource.pdfAssetId) : null;
  const newPdfId = data.pdfAssetId || null;

  if (oldPdfId !== newPdfId) {
    if (oldPdfId) {
      await Asset.updateOne({ _id: oldPdfId, referenceCount: { $gt: 0 } }, { $inc: { referenceCount: -1 } });
    }
    if (newPdfId) {
      const pdf = await Asset.findById(newPdfId);
      if (pdf) {
        pdf.referenceCount += 1;
        await pdf.save();
        resource.pdfBytes = pdf.bytes;
        resource.pdfUrl = pdf.secureUrl;
        resource.pdfPublicId = pdf.providerPublicId;
        resource.pdfResourceType = pdf.resourceType;
      }
    } else {
      resource.pdfBytes = undefined;
      resource.pdfUrl = undefined;
      resource.pdfPublicId = undefined;
      resource.pdfResourceType = undefined;
    }
    resource.pdfAssetId = newPdfId ? (newPdfId as never) : undefined;
  }

  if (data.thumbnailAssetId !== undefined) {
    const oldThumb = resource.thumbnailAssetId ? String(resource.thumbnailAssetId) : null;
    const newThumb = data.thumbnailAssetId || null;
    if (oldThumb !== newThumb) {
      if (oldThumb) {
        await Asset.updateOne({ _id: oldThumb, referenceCount: { $gt: 0 } }, { $inc: { referenceCount: -1 } });
      }
      if (newThumb) {
        const thumb = await Asset.findById(newThumb);
        if (thumb) {
          thumb.referenceCount += 1;
          await thumb.save();
          resource.thumbnailUrl = thumb.secureUrl;
        }
      } else {
        resource.thumbnailUrl = data.thumbnailUrl || '';
      }
      resource.thumbnailAssetId = newThumb ? (newThumb as never) : undefined;
    }
  } else if (typeof data.thumbnailUrl === 'string') {
    resource.thumbnailUrl = data.thumbnailUrl;
  }

  resource.title = data.title;
  resource.category = data.category;
  resource.excerpt = data.excerpt || resource.excerpt;
  resource.bodyMarkdown = data.bodyMarkdown ?? '';
  resource.bodyHtml = renderMarkdownToSafeHtml(resource.bodyMarkdown);
  resource.tags = normalizeTags(data.tags);
  resource.topic = data.topic || undefined;
  resource.level = data.level;
  resource.format = data.format;
  resource.pdfFileName = data.pdfFileName || undefined;
  resource.externalLinks = data.externalLinks ?? [];
  resource.authorName = data.authorName || resource.authorName;
  resource.sourceNote = data.sourceNote || undefined;
  resource.licenseNote = data.licenseNote || undefined;
  resource.relatedResourceIds = data.relatedResourceIds ?? [];
  resource.seo = data.seo ?? {};
  resource.version += 1;
  resource.updatedBy = req.user!.id as never;

  await resource.save();

  await recordAuditLog({
    req,
    action: 'RESOURCE_UPDATE',
    entityType: 'resource',
    entityId: String(resource._id),
    summary: `Updated resource "${resource.title}" (v${resource.version})`,
  });

  sendSuccess(res, serializeResourceDetail(resource, true));
});

export const publishResource = asyncHandler(async (req: Request, res: Response) => {
  const resource = await Resource.findById(req.params.id);
  if (!resource) throw new NotFoundError('Study resource not found.');

  const errors: string[] = [];
  if (!resource.title?.trim()) errors.push('Title is required.');
  if (!resource.excerpt?.trim() || resource.excerpt.trim().length < 15) {
    errors.push('Short description (at least 15 characters) is required.');
  }
  if (!resource.bodyMarkdown?.trim() && !resource.pdfAssetId && !resource.externalLinks?.length) {
    errors.push('Provide article content, a PDF attachment, or at least one curated external link.');
  }
  if (errors.length > 0) {
    throw new ValidationError('Resource cannot be published yet.', { publish: errors });
  }

  resource.editorialState = 'PUBLISHED';
  if (!resource.publishedAt) resource.publishedAt = new Date();
  resource.scheduledAt = null;
  resource.version += 1;
  resource.updatedBy = req.user!.id as never;
  await resource.save();

  await syncResourcePdfVisibility(resource.pdfAssetId ? String(resource.pdfAssetId) : null, true);

  await recordAuditLog({
    req,
    action: 'RESOURCE_PUBLISH',
    entityType: 'resource',
    entityId: String(resource._id),
    summary: `Published resource "${resource.title}" at /resources/${resource.slug}`,
  });

  sendSuccess(res, serializeResourceDetail(resource, true));
});

export const unpublishResource = asyncHandler(async (req: Request, res: Response) => {
  const resource = await Resource.findById(req.params.id);
  if (!resource) throw new NotFoundError('Study resource not found.');

  resource.editorialState = 'WITHDRAWN';
  resource.version += 1;
  resource.updatedBy = req.user!.id as never;
  await resource.save();

  await syncResourcePdfVisibility(resource.pdfAssetId ? String(resource.pdfAssetId) : null, false);

  await recordAuditLog({
    req,
    action: 'RESOURCE_UNPUBLISH',
    entityType: 'resource',
    entityId: String(resource._id),
    summary: `Unpublished resource "${resource.title}"`,
  });

  sendSuccess(res, serializeResourceDetail(resource, true));
});

export const scheduleResource = asyncHandler(async (req: Request, res: Response) => {
  const resource = await Resource.findById(req.params.id);
  if (!resource) throw new NotFoundError('Study resource not found.');
  const scheduledAt = new Date(req.body?.scheduledAt);
  if (Number.isNaN(scheduledAt.getTime()) || scheduledAt.getTime() <= Date.now()) {
    throw new BadRequestError('Schedule time must be in the future.');
  }

  resource.editorialState = 'SCHEDULED';
  resource.scheduledAt = scheduledAt;
  resource.version += 1;
  resource.updatedBy = req.user!.id as never;
  await resource.save();

  await recordAuditLog({
    req,
    action: 'RESOURCE_SCHEDULE',
    entityType: 'resource',
    entityId: String(resource._id),
    summary: `Scheduled resource "${resource.title}" for ${scheduledAt.toISOString()}`,
  });

  sendSuccess(res, serializeResourceDetail(resource, true));
});

export const cancelScheduleResource = asyncHandler(async (req: Request, res: Response) => {
  const resource = await Resource.findById(req.params.id);
  if (!resource) throw new NotFoundError('Study resource not found.');

  resource.editorialState = 'DRAFT';
  resource.scheduledAt = null;
  resource.version += 1;
  resource.updatedBy = req.user!.id as never;
  await resource.save();

  await recordAuditLog({
    req,
    action: 'RESOURCE_CANCEL_SCHEDULE',
    entityType: 'resource',
    entityId: String(resource._id),
    summary: `Cancelled schedule for resource "${resource.title}" (reverted to DRAFT)`,
  });

  sendSuccess(res, serializeResourceDetail(resource, true));
});

export const restoreResource = asyncHandler(async (req: Request, res: Response) => {
  const resource = await Resource.findById(req.params.id);
  if (!resource) throw new NotFoundError('Study resource not found.');

  const targetState = req.body?.publish === true ? 'PUBLISHED' : 'DRAFT';
  resource.editorialState = targetState;
  if (targetState === 'PUBLISHED' && !resource.publishedAt) {
    resource.publishedAt = new Date();
  }
  resource.version += 1;
  resource.updatedBy = req.user!.id as never;
  await resource.save();

  await syncResourcePdfVisibility(
    resource.pdfAssetId ? String(resource.pdfAssetId) : null,
    targetState === 'PUBLISHED'
  );

  await recordAuditLog({
    req,
    action: 'RESOURCE_RESTORE',
    entityType: 'resource',
    entityId: String(resource._id),
    summary: `Restored resource "${resource.title}" to ${targetState}`,
  });

  sendSuccess(res, serializeResourceDetail(resource, true));
});

export const deleteResource = asyncHandler(async (req: Request, res: Response) => {
  const resource = await Resource.findById(req.params.id);
  if (!resource) throw new NotFoundError('Study resource not found.');

  const assetIds = [
    ...(resource.pdfAssetId ? [String(resource.pdfAssetId)] : []),
    ...(resource.thumbnailAssetId ? [String(resource.thumbnailAssetId)] : []),
  ];
  for (const id of assetIds) {
    await Asset.updateOne({ _id: id, referenceCount: { $gt: 0 } }, { $inc: { referenceCount: -1 } }).catch(
      () => undefined
    );
  }

  const { Bookmark, Job } = await import('../models/index.js');
  await Promise.all([
    Bookmark.deleteMany({ targetType: 'resource', targetId: resource._id }),
    Job.updateMany(
      {},
      { $pull: { pinnedResourceIds: resource._id, excludedResourceIds: resource._id } }
    ),
    Resource.deleteOne({ _id: resource._id }),
  ]);

  await recordAuditLog({
    req,
    action: 'RESOURCE_DELETE',
    entityType: 'resource',
    entityId: String(resource._id),
    summary: `Permanently deleted study resource "${resource.title}"`,
    metadata: { slug: resource.slug, previousState: resource.editorialState },
  });

  sendSuccess(res, { deleted: true, id: String(resource._id) });
});
