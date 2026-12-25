import type { Request, Response } from 'express';
import path from 'node:path';
import { Asset } from '../models/index.js';
import { detectAllowedFileType } from '../middleware/upload.js';
import {
  CloudinaryStorageService,
  getStorageService,
  LocalDemoStorageService,
  type LogicalFolder,
} from '../services/storage/index.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ServiceUnavailableError,
} from '../utils/errors.js';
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

function inferDeliveryType(asset: {
  deliveryType?: string;
  secureUrl?: string;
  visibility?: string;
}): 'upload' | 'authenticated' {
  if (asset.secureUrl?.includes('/authenticated/')) return 'authenticated';
  if (asset.secureUrl?.includes('/upload/')) return 'upload';
  if (asset.deliveryType === 'authenticated' || asset.deliveryType === 'upload') {
    return asset.deliveryType;
  }
  return asset.visibility === 'private' ? 'authenticated' : 'upload';
}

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
      deliveryType: inferDeliveryType(a),
      altText: a.altText || '',
      referenceCount: a.referenceCount ?? 0,
      createdAt: a.createdAt,
    }))
  );
});

/**
 * Generates a short-lived signed upload payload so browsers upload directly to Cloudinary.
 * Solves Vercel's 4.5 MB serverless body limit for PDFs up to 10 MB and gives true upload progress.
 */
export const signDirectUpload = asyncHandler(async (req: Request, res: Response) => {
  if (!env.hasCloudinary) {
    sendSuccess(res, { directUploadAvailable: false, mode: 'proxy' });
    return;
  }

  const kind = req.body?.kind === 'pdf' ? 'pdf' : 'image';
  const fileSize = Number(req.body?.fileSize ?? 0);
  const fileName = String(req.body?.fileName ?? '').trim();
  const requestedFolder = String(
    req.body?.folder ?? (kind === 'pdf' ? 'cheat-sheets' : 'job-images')
  ) as LogicalFolder;

  if (kind === 'pdf' && !/\.pdf$/i.test(fileName)) {
    throw new BadRequestError('Only .pdf files are allowed for PDF uploads.');
  }
  if (kind === 'image' && !/\.(jpe?g|png|webp)$/i.test(fileName)) {
    throw new BadRequestError('Only JPEG, PNG, and WebP images are allowed.');
  }

  const maxBytes = (kind === 'pdf' ? env.MAX_PDF_UPLOAD_MB : env.MAX_IMAGE_UPLOAD_MB) * 1024 * 1024;
  if (!Number.isFinite(fileSize) || fileSize <= 0) {
    throw new BadRequestError('Invalid file size.');
  }
  if (fileSize > maxBytes) {
    const label = kind === 'pdf' ? `${env.MAX_PDF_UPLOAD_MB} MB` : `${env.MAX_IMAGE_UPLOAD_MB} MB`;
    throw new BadRequestError(`File exceeds the maximum allowed size of ${label}.`);
  }

  const folder: LogicalFolder = ALLOWED_FOLDERS.has(requestedFolder)
    ? requestedFolder
    : kind === 'pdf'
      ? 'cheat-sheets'
      : 'job-images';

  // Store PDFs with deliveryType='authenticated' when private OR 'upload' when explicitly public.
  // Because our download/preview route authorizes via editorialState === 'PUBLISHED' and signs
  // delivery URLs using the stored deliveryType, drafts are never leaked either way.
  const visibility: 'public' | 'private' =
    kind === 'pdf' && req.body?.visibility === 'private' ? 'private' : 'public';
  const deliveryType: 'upload' | 'authenticated' =
    visibility === 'private' ? 'authenticated' : 'upload';

  const service = new CloudinaryStorageService();
  const signed = service.createSignedUploadParams({ folder, kind, deliveryType });

  sendSuccess(res, {
    directUploadAvailable: true,
    mode: 'cloudinary-direct',
    ...signed,
    visibility,
    maxBytes,
  });
});

/**
 * Verifies a completed direct-to-Cloudinary upload server-side via Cloudinary Admin API
 * before persisting the Asset document in MongoDB. Failed uploads never create broken records.
 */
export const confirmDirectUpload = asyncHandler(async (req: Request, res: Response) => {
  if (!env.hasCloudinary) {
    throw new ServiceUnavailableError('Cloudinary is not configured.');
  }

  const publicId = String(req.body?.publicId ?? '').trim();
  const resourceType = req.body?.resourceType === 'raw' ? 'raw' : 'image';
  const deliveryType = req.body?.deliveryType === 'authenticated' ? 'authenticated' : 'upload';
  const requestedFolder = String(
    req.body?.folder ?? (resourceType === 'raw' ? 'cheat-sheets' : 'job-images')
  ) as LogicalFolder;
  const originalName = String(req.body?.originalName ?? '')
    .replace(/[^a-zA-Z0-9._-\s]/g, '')
    .slice(0, 120);

  if (!publicId || !publicId.startsWith(`${env.CLOUDINARY_FOLDER_PREFIX}/`)) {
    throw new BadRequestError('Invalid uploaded asset identifier.');
  }

  const folder: LogicalFolder = ALLOWED_FOLDERS.has(requestedFolder)
    ? requestedFolder
    : resourceType === 'raw'
      ? 'cheat-sheets'
      : 'job-images';

  const service = new CloudinaryStorageService();
  let verified;
  try {
    verified = await service.verifyUploadedResource({ publicId, resourceType, deliveryType });
  } catch (err) {
    logger.warn('cloudinary_verify_failed', { publicId, resourceType, error: err });
    throw new BadRequestError('Could not verify the uploaded file on Cloudinary. Please try uploading again.');
  }

  const maxBytes =
    (resourceType === 'raw' ? env.MAX_PDF_UPLOAD_MB : env.MAX_IMAGE_UPLOAD_MB) * 1024 * 1024;
  if (verified.bytes > maxBytes) {
    await service
      .delete({
        providerPublicId: verified.publicId,
        resourceType: verified.resourceType,
        visibility: verified.deliveryType === 'authenticated' ? 'private' : 'public',
        deliveryType: verified.deliveryType,
      })
      .catch(() => undefined);
    throw new BadRequestError('Uploaded file exceeded the maximum allowed size and was removed.');
  }

  const format = resourceType === 'raw' ? 'pdf' : verified.format.toLowerCase();
  const allowedFormats = resourceType === 'raw' ? new Set(['pdf']) : new Set(['jpg', 'jpeg', 'png', 'webp']);
  if (!allowedFormats.has(format)) {
    await service
      .delete({
        providerPublicId: verified.publicId,
        resourceType: verified.resourceType,
        visibility: verified.deliveryType === 'authenticated' ? 'private' : 'public',
        deliveryType: verified.deliveryType,
      })
      .catch(() => undefined);
    throw new BadRequestError(`Unsupported file format "${format}". Only JPEG, PNG, WebP, and PDF are allowed.`);
  }

  const visibility: 'public' | 'private' =
    verified.deliveryType === 'authenticated' ? 'private' : 'public';

  const asset = await Asset.create({
    provider: 'cloudinary',
    providerPublicId: verified.publicId,
    resourceType: verified.resourceType,
    format,
    storageKey: verified.publicId,
    folder,
    bytes: verified.bytes,
    width: verified.width,
    height: verified.height,
    secureUrl: verified.secureUrl,
    visibility,
    deliveryType: verified.deliveryType,
    createdBy: req.user!.id,
    referenceCount: 0,
  });

  await recordAuditLog({
    req,
    action: 'ASSET_UPLOAD',
    entityType: 'asset',
    entityId: String(asset._id),
    summary: `Uploaded ${resourceType === 'raw' ? 'PDF' : 'IMAGE'} (${Math.round(verified.bytes / 1024)} KB) to ${folder}`,
  });

  sendCreated(res, {
    id: String(asset._id),
    provider: asset.provider,
    providerPublicId: asset.providerPublicId,
    resourceType: asset.resourceType,
    deliveryType: asset.deliveryType,
    format: asset.format,
    bytes: asset.bytes,
    width: asset.width,
    height: asset.height,
    url: asset.secureUrl,
    visibility: asset.visibility,
    originalName,
  });
});

export const uploadAsset = asyncHandler(async (req: Request, res: Response) => {
  const file = req.file;
  if (!file || !file.buffer) {
    throw new BadRequestError('No file provided. Please select a valid image or PDF file.');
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

  const visibility: 'public' | 'private' =
    detected.kind === 'pdf' && req.body?.visibility === 'private' ? 'private' : 'public';

  const storage = getStorageService();
  let stored;
  try {
    stored = await storage.upload({
      buffer: file.buffer,
      folder,
      kind: detected.kind,
      mimeType: detected.mimeType,
      extension: detected.extension,
      visibility,
    });
  } catch (err) {
    logger.error('asset_upload_provider_error', { folder, kind: detected.kind, error: err });
    throw new ServiceUnavailableError(
      'Cloud storage upload failed. Check Cloudinary credentials and try again.',
      'STORAGE_UPLOAD_FAILED'
    );
  }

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
    deliveryType: stored.deliveryType,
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
    providerPublicId: asset.providerPublicId,
    resourceType: asset.resourceType,
    deliveryType: asset.deliveryType,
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
      deliveryType: inferDeliveryType(asset),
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
