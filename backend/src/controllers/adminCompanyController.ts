import type { Request, Response } from 'express';
import { Asset, Company, Job } from '../models/index.js';
import { escapeRegex, normalizeText, slugify } from '../services/slug.js';
import { serializeCompany } from '../services/serializers.js';
import { recordAuditLog } from '../services/audit.js';
import { ConflictError, NotFoundError } from '../utils/errors.js';
import { asyncHandler, buildPagination, sendCreated, sendPaginated, sendSuccess } from '../utils/response.js';

export const listCompanies = asyncHandler(async (req: Request, res: Response) => {
  const q = String(req.query.q ?? '').trim();
  const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit ?? '30'), 10) || 30));

  const filter = q ? { name: new RegExp(escapeRegex(q), 'i') } : {};
  const [total, items] = await Promise.all([
    Company.countDocuments(filter),
    Company.find(filter)
      .sort({ name: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  // Attach job reference count
  const ids = items.map((i) => i._id);
  const counts = ids.length
    ? await Job.aggregate([
        { $match: { companyId: { $in: ids } } },
        { $group: { _id: '$companyId', count: { $sum: 1 } } },
      ])
    : [];
  const countMap = new Map<string, number>(counts.map((c) => [String(c._id), c.count]));

  sendPaginated(
    res,
    items.map((c) => ({
      ...serializeCompany(c),
      jobCount: countMap.get(String(c._id)) ?? 0,
    })),
    buildPagination(page, limit, total)
  );
});

export const createCompany = asyncHandler(async (req: Request, res: Response) => {
  const { name, website, logoAssetId, logoUrl, summary, verifiedSourceUrl } = req.body as {
    name: string;
    website?: string;
    logoAssetId?: string;
    logoUrl?: string;
    summary?: string;
    verifiedSourceUrl?: string;
  };

  const normalizedName = normalizeText(name);
  const existing = await Company.findOne({ normalizedName }).lean();
  if (existing) {
    throw new ConflictError(`A company named "${existing.name}" already exists.`, {
      existingCompany: serializeCompany(existing),
    });
  }

  let slug = slugify(name, 80);
  const slugExists = await Company.findOne({ slug }).lean();
  if (slugExists) {
    slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
  }

  let finalLogoUrl = logoUrl || '';
  if (logoAssetId) {
    const asset = await Asset.findById(logoAssetId);
    if (asset) {
      finalLogoUrl = asset.secureUrl;
      asset.referenceCount += 1;
      await asset.save();
    }
  }

  const company = await Company.create({
    name: name.trim(),
    normalizedName,
    slug,
    website: website || '',
    logoAssetId: logoAssetId || undefined,
    logoUrl: finalLogoUrl,
    summary: summary || '',
    verifiedSourceUrl: verifiedSourceUrl || '',
    createdBy: req.user!.id,
    updatedBy: req.user!.id,
  });

  await recordAuditLog({
    req,
    action: 'COMPANY_CREATE',
    entityType: 'company',
    entityId: String(company._id),
    summary: `Created company "${company.name}"`,
  });

  sendCreated(res, serializeCompany(company));
});

export const updateCompany = asyncHandler(async (req: Request, res: Response) => {
  const company = await Company.findById(req.params.id);
  if (!company) throw new NotFoundError('Company not found.');

  const { name, website, logoAssetId, logoUrl, summary, verifiedSourceUrl } = req.body as {
    name: string;
    website?: string;
    logoAssetId?: string;
    logoUrl?: string;
    summary?: string;
    verifiedSourceUrl?: string;
  };

  const normalizedName = normalizeText(name);
  const conflict = await Company.findOne({
    normalizedName,
    _id: { $ne: company._id },
  }).lean();
  if (conflict) {
    throw new ConflictError(`Another company named "${conflict.name}" already exists.`);
  }

  company.name = name.trim();
  company.normalizedName = normalizedName;
  company.website = website || '';
  company.summary = summary || '';
  company.verifiedSourceUrl = verifiedSourceUrl || '';
  company.updatedBy = req.user!.id as never;

  if (logoAssetId && logoAssetId !== String(company.logoAssetId ?? '')) {
    const newAsset = await Asset.findById(logoAssetId);
    if (newAsset) {
      if (company.logoAssetId) {
        await Asset.updateOne(
          { _id: company.logoAssetId, referenceCount: { $gt: 0 } },
          { $inc: { referenceCount: -1 } }
        );
      }
      company.logoAssetId = newAsset._id as never;
      company.logoUrl = newAsset.secureUrl;
      newAsset.referenceCount += 1;
      await newAsset.save();
    }
  } else if (typeof logoUrl === 'string' && !logoAssetId) {
    company.logoUrl = logoUrl;
  }

  await company.save();

  await recordAuditLog({
    req,
    action: 'COMPANY_UPDATE',
    entityType: 'company',
    entityId: String(company._id),
    summary: `Updated company "${company.name}"`,
  });

  sendSuccess(res, serializeCompany(company));
});

export const deleteCompany = asyncHandler(async (req: Request, res: Response) => {
  const company = await Company.findById(req.params.id);
  if (!company) throw new NotFoundError('Company not found.');

  const jobCount = await Job.countDocuments({ companyId: company._id });
  if (jobCount > 0) {
    throw new ConflictError(
      `Cannot delete "${company.name}" because ${jobCount} job(s) reference it. Reassign those jobs first.`
    );
  }

  if (company.logoAssetId) {
    await Asset.updateOne(
      { _id: company.logoAssetId, referenceCount: { $gt: 0 } },
      { $inc: { referenceCount: -1 } }
    );
  }

  await Company.deleteOne({ _id: company._id });

  await recordAuditLog({
    req,
    action: 'COMPANY_DELETE',
    entityType: 'company',
    entityId: String(company._id),
    summary: `Deleted company "${company.name}"`,
  });

  sendSuccess(res, { deleted: true });
});
