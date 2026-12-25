import type { IJob } from '../models/Job.js';
import type { IResource } from '../models/Resource.js';
import type { ICompany } from '../models/Company.js';
import type { IUser } from '../models/User.js';
import { computeJobLifecycle, type ComputedLifecycle } from '../services/lifecycle.js';
import { stripHtmlToText } from '../services/sanitize.js';

export function serializeCompany(company: ICompany | Record<string, unknown>) {
  const c = company as ICompany;
  return {
    id: String(c._id),
    name: c.name,
    slug: c.slug,
    website: c.website || '',
    logoUrl: c.logoUrl || '',
    summary: c.summary || '',
    verifiedSourceUrl: c.verifiedSourceUrl || '',
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
}

import { ADMIN_PERMISSION_KEYS } from '../config/permissions.js';

export function serializeUser(user: IUser) {
  const effectivePermissions =
    user.role === 'OWNER'
      ? [...ADMIN_PERMISSION_KEYS]
      : user.role === 'ADMIN'
        ? Array.isArray(user.permissions)
          ? user.permissions
          : []
        : [];

  return {
    id: String(user._id),
    email: user.email,
    displayName: user.displayName,
    role: user.role,
    permissions: effectivePermissions,
    isActive: Boolean(user.isActive),
    lastLoginAt: user.lastLoginAt ?? null,
    emailVerified: Boolean(user.emailVerified),
    preferences: {
      skills: user.preferences?.skills ?? [],
      preferredRoles: user.preferences?.preferredRoles ?? [],
      preferredLocations: user.preferences?.preferredLocations ?? [],
      batchYears: user.preferences?.batchYears ?? [],
      alertConsent: Boolean(user.preferences?.alertConsent),
    },
    createdAt: user.createdAt,
  };
}

export function serializeJobCard(job: IJob, now: Date = new Date()) {
  const lifecycle: ComputedLifecycle = computeJobLifecycle(
    {
      editorialState: job.editorialState,
      deadlineMode: job.deadlineMode,
      deadlineAt: job.deadlineAt,
      manualExpiredAt: job.manualExpiredAt,
      archivedAt: job.archivedAt,
    },
    now
  );

  return {
    id: String(job._id),
    slug: job.slug,
    title: job.title,
    company: {
      id: String(job.companyId),
      name: job.companyNameSnapshot,
      logoUrl: job.companyLogoSnapshot || '',
    },
    category: job.category,
    employmentType: job.employmentType,
    candidateSegment: job.candidateSegment,
    locations: job.locations ?? [],
    workMode: job.workMode,
    compensation: job.compensation,
    experience: job.experience,
    batchYears: job.batchYears ?? [],
    skills: (job.skills ?? []).slice(0, 8),
    deadlineMode: job.deadlineMode,
    deadlineAt: job.deadlineAt ?? null,
    deadlineDateOnly: Boolean(job.deadlineDateOnly),
    publishedAt: job.publishedAt ?? null,
    updatedAt: job.updatedAt,
    isFeatured: Boolean(job.isFeatured),
    lifecycleStatus: lifecycle.status,
    daysUntilDeadline: lifecycle.daysUntilDeadline,
    isApplyAllowed: lifecycle.isApplyAllowed,
  };
}

export function serializeJobDetail(job: IJob, now: Date = new Date(), includeAdminFields = false) {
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

  const base = {
    ...serializeJobCard(job, now),
    skills: job.skills ?? [],
    qualifications: job.qualifications ?? [],
    branches: job.branches ?? [],
    otherCriteria: job.otherCriteria || '',
    sections: {
      aboutCompany: job.sections?.aboutCompany || '',
      overview: job.sections?.overview || '',
      responsibilities: job.sections?.responsibilities || '',
      requiredQualifications: job.sections?.requiredQualifications || '',
      preferredQualifications: job.sections?.preferredQualifications || '',
      selectionProcess: job.sections?.selectionProcess || '',
      additionalDetails: job.sections?.additionalDetails || '',
    },
    plainDescription: stripHtmlToText(
      [job.sections?.overview, job.sections?.responsibilities, job.sections?.requiredQualifications]
        .filter(Boolean)
        .join(' '),
      480
    ),
    sourceUrl: job.sourceUrl || '',
    externalRef: job.externalRef || '',
    verifiedAt: job.verifiedAt ?? null,
    featuredImage: job.featuredImage ?? null,
    galleryImages: (job.galleryImages ?? []).slice().sort((a, b) => a.order - b.order),
    seo: {
      title: job.seo?.title || '',
      description: job.seo?.description || '',
    },
    lifecycle,
    // Public never exposes arbitrary raw applyUrl for expired/withdrawn jobs
    hasApplyLink: Boolean(job.applyUrl) && lifecycle.isApplyAllowed,
  };

  if (!includeAdminFields) {
    return base;
  }

  return {
    ...base,
    applyUrl: job.applyUrl || '',
    editorialState: job.editorialState,
    scheduledAt: job.scheduledAt ?? null,
    manualExpiredAt: job.manualExpiredAt ?? null,
    archivedAt: job.archivedAt ?? null,
    editorConfirmed: Boolean(job.editorConfirmed),
    duplicateOverride: Boolean(job.duplicateOverride),
    slugLocked: Boolean(job.slugLocked),
    slugAliases: job.slugAliases ?? [],
    pinnedResourceIds: (job.pinnedResourceIds ?? []).map(String),
    excludedResourceIds: (job.excludedResourceIds ?? []).map(String),
    stats: job.stats ?? { views: 0, applyClicks: 0, saveCount: 0 },
    version: job.version ?? 1,
    createdAt: job.createdAt,
  };
}

export function serializeResourceCard(resource: IResource) {
  return {
    id: String(resource._id),
    slug: resource.slug,
    title: resource.title,
    category: resource.category,
    excerpt: resource.excerpt,
    tags: resource.tags ?? [],
    topic: resource.topic || '',
    level: resource.level,
    format: resource.format,
    thumbnailUrl: resource.thumbnailUrl || '',
    hasPdf: Boolean(resource.pdfAssetId),
    pdfBytes: resource.pdfBytes ?? null,
    pdfFileName: resource.pdfFileName || '',
    authorName: resource.authorName || 'Editorial Team',
    publishedAt: resource.publishedAt ?? null,
    updatedAt: resource.updatedAt,
  };
}

export function serializeResourceDetail(resource: IResource, includeAdminFields = false) {
  const base = {
    ...serializeResourceCard(resource),
    bodyHtml: resource.bodyHtml || '',
    externalLinks: resource.externalLinks ?? [],
    sourceNote: resource.sourceNote || '',
    licenseNote: resource.licenseNote || '',
    seo: {
      title: resource.seo?.title || '',
      description: resource.seo?.description || '',
    },
    downloadUrl: resource.pdfAssetId && resource.editorialState === 'PUBLISHED'
      ? `/api/v1/resources/${encodeURIComponent(resource.slug)}/download`
      : null,
  };

  if (!includeAdminFields) return base;

  return {
    ...base,
    bodyMarkdown: resource.bodyMarkdown || '',
    editorialState: resource.editorialState,
    scheduledAt: resource.scheduledAt ?? null,
    pdfAssetId: resource.pdfAssetId ? String(resource.pdfAssetId) : null,
    pdfUrl: resource.pdfUrl || null,
    pdfPublicId: resource.pdfPublicId || null,
    pdfResourceType: resource.pdfResourceType || null,
    thumbnailAssetId: resource.thumbnailAssetId ? String(resource.thumbnailAssetId) : null,
    relatedResourceIds: (resource.relatedResourceIds ?? []).map(String),
    stats: resource.stats ?? { views: 0, downloads: 0, saveCount: 0 },
    version: resource.version ?? 1,
    createdAt: resource.createdAt,
  };
}
