import type { Request, Response } from 'express';
import path from 'node:path';
import { Asset } from '../models/index.js';
import { detectAllowedFileType } from '../middleware/upload.js';
import {
  getStorageService,
  LocalDemoStorageService,
  type LogicalFolder,
} from '../services/storage/index.js';
import { env } from '../config/env.js';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../utils/errors.js';
import { asyncHandler, sendCreated, sendSuccess } from '../utils/response.js';
import { recordAuditLog } from '../services/audit.js';

const ALLOWED_FOLDERS = new Set<LogicalFolder>([
  'company-logos',
  'job-images',
  'resource-thumbnails',
  'cheat-sheets',
  'short-notes',
  'interview-materials',
]);

export const listAssets = asyncHandler(async (req: Request, res: Response) => {
  const folder = String(req.query.folder ?? '').trim();
  const filter = folder && folder !== 'all' ? { folder } : {};
  const assets = await Asset.find(filter).sort({ createdAt: -1 }).limit(120).lean();

  sendSuccess(
    res,
    assets.map((a) => ({
      id: String(a._id),
      provider: a.provider,
      resourceType: a.resourceType,
      format: a.format,
      folder: a.folder,
      bytes: a.bytes,
      url: a.secureUrl,
      visibility: a.visibility,
      altText: a.altText || '',
      referenceCount: a.referenceCount ?? 0,
      createdAt: a.createdAt,
    }))
  );
});

export const uploadAsset = asyncHandler(async (req: Request, res: Response) => {
  const file = req.file;
  if (!file || !file.buffer) {
    throw new BadRequestError('No file provided.');
  }

  const detected = detectAllowedFileType(file.buffer);
  if (!detected) {
    throw new BadRequestError(
      'Unsupported or invalid file content. Only JPEG, PNG, WebP images and valid PDF files are accepted.'
    );
  }

  const maxBytes =
    (detected.kind === 'pdf' ? env.MAX_PDF_UPLOAD_MB : env.MAX_IMAGE_UPLOAD_MB) * 1024 * 1024;
  if (file.buffer.length > maxBytes) {
    const limitLabel = detected.kind === 'pdf' ? `${env.MAX_PDF_UPLOAD_MB} MB` : `${env.MAX_IMAGE_UPLOAD_MB} MB`;
    throw new BadRequestError(`File exceeds the ${limitLabel} limit for ${detected.kind.toUpperCase()} uploads.`);
  }

  const requestedFolder = String(req.body?.folder ?? (detected.kind === 'pdf' ? 'cheat-sheets' : 'job-images')) as LogicalFolder;
  const folder: LogicalFolder = ALLOWED_FOLDERS.has(requestedFolder)
    ? requestedFolder
    : detected.kind === 'pdf'
      ? 'cheat-sheets'
      : 'job-images';

  const visibility = detected.kind === 'pdf' && req.body?.visibility !== 'public' ? 'private' : 'public';

  const storage = getStorageService();
  const stored = await storage.upload({
    buffer: file.buffer,
    folder,
    kind: detected.kind,
    mimeType: detected.mimeType,
    extension: detected.extension,
    visibility,
  });

  const asset = await Asset.create({
    provider: stored.provider,
    providerPublicId: stored.providerPublicId,
    resourceType: stored.resourceType,
    format: stored.format,
    storageKey: stored.storageKey,
    folder,
    bytes: stored.bytes,
    width: stored.width,
    height: stored.height,
    secureUrl: stored.secureUrl,
    visibility: stored.visibility,
    altText: typeof req.body?.altText === 'string' ? req.body.altText.slice(0, 240) : undefined,
    caption: typeof req.body?.caption === 'string' ? req.body.caption.slice(0, 300) : undefined,
    createdBy: req.user!.id,
    referenceCount: 0,
  });

  await recordAuditLog({
    req,
    action: 'ASSET_UPLOAD',
    entityType: 'asset',
    entityId: String(asset._id),
    summary: `Uploaded ${detected.kind.toUpperCase()} (${Math.round(stored.bytes / 1024)} KB) to ${folder}`,
  });

  sendCreated(res, {
    id: String(asset._id),
    provider: asset.provider,
    resourceType: asset.resourceType,
    format: asset.format,
    bytes: asset.bytes,
    width: asset.width,
    height: asset.height,
    url: asset.secureUrl,
    visibility: asset.visibility,
    originalName: file.originalname.replace(/[^a-zA-Z0-9._-\s]/g, '').slice(0, 120),
  });
});

export const deleteAsset = asyncHandler(async (req: Request, res: Response) => {
  const asset = await Asset.findById(req.params.id);
  if (!asset) throw new NotFoundError('Asset not found.');

  // Cross-check live references across Companies, Jobs, and Resources to prevent deleting shared media
  const { Company, Job, Resource } = await import('../models/index.js');
  const [companyRefs, jobRefs, resourceRefs] = await Promise.all([
    Company.countDocuments({ logoAssetId: asset._id }),
    Job.countDocuments({
      $or: [{ 'featuredImage.assetId': asset._id }, { 'galleryImages.assetId': asset._id }],
    }),
    Resource.countDocuments({
      $or: [{ pdfAssetId: asset._id }, { thumbnailAssetId: asset._id }],
    }),
  ]);
  const totalRefs = companyRefs + jobRefs + resourceRefs;

  if (totalRefs > 0 || asset.referenceCount > 0) {
    throw new ConflictError(
      `This file is still in use (${totalRefs || asset.referenceCount} reference(s)). Remove its reference from published content before deleting.`,
      { companyRefs, jobRefs, resourceRefs }
    );
  }

  const storage = getStorageService();
  await storage
    .delete({
      providerPublicId: asset.providerPublicId,
      resourceType: asset.resourceType,
      visibility: asset.visibility,
    })
    .catch(() => undefined);

  await Asset.deleteOne({ _id: asset._id });

  await recordAuditLog({
    req,
    action: 'ASSET_DELETE',
    entityType: 'asset',
    entityId: String(asset._id),
    summary: `Deleted asset ${asset.storageKey}`,
  });

  sendSuccess(res, { deleted: true });
});

/**
 * Local demo asset delivery route (disabled in production).
 * Enforces visibility: private/draft PDFs require authenticated ADMIN/OWNER session.
 */
export const serveDemoAsset = asyncHandler(async (req: Request, res: Response) => {
  if (env.isProduction) {
    throw new NotFoundError('Not found.');
  }

  const rawKey = decodeURIComponent(String(req.params.key ?? ''));
  const asset = await Asset.findOne({ storageKey: rawKey, provider: 'local-demo' }).lean();
  if (!asset) {
    throw new NotFoundError('Asset not found.');
  }

  if (asset.visibility === 'private') {
    if (!req.user || (req.user.role !== 'ADMIN' && req.user.role !== 'OWNER')) {
      throw new ForbiddenError('Draft attachment is private.');
    }
  }

  const safePath = LocalDemoStorageService.resolveSafePath(asset.storageKey);
  if (!safePath) throw new NotFoundError('Asset path invalid.');

  const mimeMap: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    pdf: 'application/pdf',
  };
  res.setHeader('Content-Type', mimeMap[asset.format.toLowerCase()] ?? 'application/octet-stream');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.query.download === '1') {
    res.setHeader('Content-Disposition', `attachment; filename="resource.${asset.format}"`);
  }
  res.sendFile(path.resolve(safePath));
});
