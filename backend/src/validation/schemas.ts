import { z } from 'zod';
import { isSafeHttpOrHttpsUrl, isSafeHttpsUrl } from '../services/sanitize.js';

const objectIdRegex = /^[a-f\d]{24}$/i;
export const objectIdSchema = z.string().regex(objectIdRegex, 'Invalid identifier');

const safeOptionalUrl = z
  .string()
  .trim()
  .max(1000)
  .optional()
  .or(z.literal(''))
  .refine((val) => !val || isSafeHttpOrHttpsUrl(val), {
    message: 'URL must start with https:// or http://',
  });

const safeOptionalHttpsUrl = z
  .string()
  .trim()
  .max(1000)
  .optional()
  .or(z.literal(''))
  .refine((val) => !val || isSafeHttpsUrl(val, process.env.NODE_ENV !== 'production'), {
    message: 'Official URL must be a valid public HTTPS link',
  });

export const registerSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(80, 'Full name must be 80 characters or fewer.'),
  email: z
    .string()
    .trim()
    .email('Enter a valid email address.')
    .max(160, 'Email address must be 160 characters or fewer.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password must be 128 characters or fewer.')
    .regex(/[A-Za-z]/, 'Password must include at least one letter.')
    .regex(/[0-9]/, 'Password must include at least one number.'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(160),
  password: z.string().min(1, 'Password is required').max(128),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required').max(128),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .max(128),
});

export const updatePreferencesSchema = z.object({
  displayName: z.string().trim().min(2).max(80).optional(),
  skills: z.array(z.string().trim().max(40)).max(30).optional(),
  preferredRoles: z.array(z.string().trim().max(60)).max(15).optional(),
  preferredLocations: z.array(z.string().trim().max(60)).max(15).optional(),
  batchYears: z.array(z.coerce.number().int().min(2000).max(2035)).max(10).optional(),
  alertConsent: z.boolean().optional(),
});

export const companySchema = z.object({
  name: z.string().trim().min(1, 'Company name is required').max(140),
  website: safeOptionalUrl,
  logoAssetId: objectIdSchema.optional().or(z.literal('')),
  logoUrl: safeOptionalUrl,
  summary: z.string().trim().max(1500).optional(),
  verifiedSourceUrl: safeOptionalUrl,
});

const jobLocationSchema = z.object({
  city: z.string().trim().max(80).optional(),
  state: z.string().trim().max(80).optional(),
  country: z.string().trim().max(80).default('India'),
  label: z.string().trim().min(1).max(140),
});

const jobMediaItemSchema = z.object({
  assetId: objectIdSchema.optional(),
  url: z.string().trim().min(1).max(1000).refine(
    (v) => v.startsWith('/api/') || isSafeHttpOrHttpsUrl(v),
    'Invalid media URL'
  ),
  altText: z.string().trim().min(1, 'Alt text is required for accessibility').max(240),
  caption: z.string().trim().max(300).optional(),
  order: z.coerce.number().int().min(0).max(20).default(0),
});

export const jobDraftSchema = z.object({
  companyId: objectIdSchema.optional(),
  title: z.string().trim().max(180).default(''),
  category: z.string().trim().max(60).default('software'),
  employmentType: z
    .enum(['full-time', 'internship', 'contract', 'part-time', 'other'])
    .default('full-time'),
  candidateSegment: z.enum(['fresher', 'experienced', 'both']).default('fresher'),
  locations: z.array(jobLocationSchema).max(15).default([]),
  workMode: z.enum(['remote', 'hybrid', 'on-site', 'not-disclosed']).default('not-disclosed'),
  compensation: z
    .object({
      disclosed: z.boolean().default(false),
      min: z.coerce.number().min(0).max(100000000).optional().nullable(),
      max: z.coerce.number().min(0).max(100000000).optional().nullable(),
      currency: z.string().trim().max(10).default('INR'),
      frequency: z.enum(['MONTHLY', 'YEARLY']).optional(),
      displayText: z.string().trim().max(120).optional(),
    })
    .default({ disclosed: false, currency: 'INR' }),
  qualifications: z.array(z.string().trim().max(80)).max(20).default([]),
  branches: z.array(z.string().trim().max(80)).max(25).default([]),
  batchYears: z.array(z.coerce.number().int().min(2000).max(2035)).max(15).default([]),
  experience: z
    .object({
      disclosed: z.boolean().default(false),
      minYears: z.coerce.number().min(0).max(50).optional().nullable(),
      maxYears: z.coerce.number().min(0).max(50).optional().nullable(),
    })
    .default({ disclosed: false }),
  skills: z.array(z.string().trim().max(50)).max(40).default([]),
  otherCriteria: z.string().trim().max(1000).optional(),
  sections: z
    .object({
      aboutCompany: z.string().max(15000).optional(),
      overview: z.string().max(15000).optional(),
      responsibilities: z.string().max(15000).optional(),
      requiredQualifications: z.string().max(15000).optional(),
      preferredQualifications: z.string().max(15000).optional(),
      selectionProcess: z.string().max(15000).optional(),
      additionalDetails: z.string().max(15000).optional(),
    })
    .default({}),
  applyUrl: safeOptionalHttpsUrl,
  sourceUrl: safeOptionalUrl,
  externalRef: z.string().trim().max(120).optional(),
  deadlineMode: z
    .enum(['SPECIFIC_DATE', 'OPEN_UNTIL_FILLED', 'NOT_DISCLOSED'])
    .default('NOT_DISCLOSED'),
  deadlineInput: z.string().trim().max(60).optional().nullable(),
  verifiedAt: z.string().trim().max(60).optional().nullable(),
  editorConfirmed: z.boolean().default(false),
  duplicateOverride: z.boolean().default(false),
  featuredImage: jobMediaItemSchema.optional().nullable(),
  galleryImages: z.array(jobMediaItemSchema).max(10).default([]),
  pinnedResourceIds: z.array(objectIdSchema).max(12).default([]),
  excludedResourceIds: z.array(objectIdSchema).max(30).default([]),
  isFeatured: z.boolean().default(false),
  suggestedSlug: z.string().trim().max(120).optional(),
  seo: z
    .object({
      title: z.string().trim().max(120).optional(),
      description: z.string().trim().max(320).optional(),
    })
    .default({}),
  version: z.coerce.number().int().min(1).optional(),
});

export function validateJobForPublish(data: z.infer<typeof jobDraftSchema>): string[] {
  const errors: string[] = [];
  if (!data.companyId) errors.push('Company is required before publishing.');
  if (!data.title || data.title.trim().length < 3) errors.push('Job title (at least 3 characters) is required.');
  if (!data.category) errors.push('Job category is required.');
  if (!data.locations.length && data.workMode !== 'remote') {
    errors.push('At least one location is required (or select Remote work mode).');
  }
  if (!data.applyUrl || !isSafeHttpsUrl(data.applyUrl, process.env.NODE_ENV !== 'production')) {
    errors.push('A verified HTTPS Official Apply URL is required.');
  }
  if (!data.sourceUrl || !isSafeHttpOrHttpsUrl(data.sourceUrl)) {
    errors.push('An official source URL (evidence) is required.');
  }
  if (data.deadlineMode === 'SPECIFIC_DATE' && !data.deadlineInput) {
    errors.push('Last date is required when deadline mode is Specific Date.');
  }
  if (
    data.experience.disclosed &&
    data.experience.minYears != null &&
    data.experience.maxYears != null &&
    data.experience.maxYears < data.experience.minYears
  ) {
    errors.push('Maximum experience cannot be less than minimum experience.');
  }
  if (
    data.compensation.disclosed &&
    data.compensation.min != null &&
    data.compensation.max != null &&
    data.compensation.max < data.compensation.min
  ) {
    errors.push('Maximum salary/stipend cannot be less than minimum.');
  }
  if (!data.editorConfirmed) {
    errors.push('Editor verification confirmation is required before publishing.');
  }
  return errors;
}

export const resourceDraftSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(180),
  suggestedSlug: z.string().trim().max(120).optional(),
  category: z.enum(['cheat-sheets', 'notes', 'interview-prep', 'roadmaps', 'free-learning']),
  excerpt: z.string().trim().max(400).default(''),
  bodyMarkdown: z.string().max(100000).default(''),
  tags: z.array(z.string().trim().max(50)).max(30).default([]),
  topic: z.string().trim().max(80).optional(),
  level: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner'),
  format: z.enum(['ARTICLE', 'PDF', 'LINK', 'COMBINED']).default('ARTICLE'),
  thumbnailAssetId: objectIdSchema.optional().or(z.literal('')).nullable(),
  thumbnailUrl: safeOptionalUrl.nullable(),
  pdfAssetId: objectIdSchema.optional().or(z.literal('')).nullable(),
  pdfFileName: z.string().trim().max(160).optional(),
  pdfBytes: z.coerce.number().min(0).optional(),
  externalLinks: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(120),
        url: z.string().trim().max(1000).refine(isSafeHttpOrHttpsUrl, 'Must be a valid HTTP/HTTPS URL'),
        description: z.string().trim().max(240).optional(),
      })
    )
    .max(20)
    .default([]),
  authorName: z.string().trim().max(80).default('Editorial Team'),
  sourceNote: z.string().trim().max(400).optional(),
  licenseNote: z.string().trim().max(400).optional(),
  relatedResourceIds: z.array(objectIdSchema).max(12).default([]),
  seo: z
    .object({
      title: z.string().trim().max(120).optional(),
      description: z.string().trim().max(320).optional(),
    })
    .default({}),
  version: z.coerce.number().int().min(1).optional(),
});

export const reportCreateSchema = z.object({
  jobSlug: z.string().trim().max(160).optional(),
  jobId: objectIdSchema.optional(),
  reason: z.enum(['expired', 'wrong_link', 'incorrect_info', 'suspicious', 'other']),
  message: z.string().trim().min(10, 'Please describe the issue (at least 10 characters).').max(1200),
  contactEmail: z.string().trim().email('Invalid email').max(160).optional().or(z.literal('')),
});

export const reportUpdateSchema = z.object({
  status: z.enum(['OPEN', 'RESOLVED', 'DISMISSED']),
  resolutionNote: z.string().trim().max(600).optional(),
});

export const analyticsEventSchema = z.object({
  eventType: z.enum([
    'job_view',
    'resource_view',
    'search_query',
    'prepare_popup_open',
    'prepare_popup_continue',
  ]),
  targetSlug: z.string().trim().max(160).optional(),
  source: z.string().trim().max(120).optional(),
  medium: z.string().trim().max(80).optional(),
  campaign: z.string().trim().max(100).optional(),
  skill: z.string().trim().max(64).optional(),
});

import { ADMIN_PERMISSION_KEYS } from '../config/permissions.js';

export const settingsUpdateSchema = z.object({
  siteName: z.string().trim().min(2).max(100).optional(),
  tagline: z.string().trim().max(200).optional(),
  contactEmail: z.string().trim().email().max(160).optional().or(z.literal('')),
  socialLinks: z
    .object({
      youtube: safeOptionalHttpsUrl,
      instagram: safeOptionalHttpsUrl,
      whatsapp: safeOptionalHttpsUrl,
      telegram: safeOptionalHttpsUrl,
    })
    .optional(),
  jobCategories: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  popularSkills: z.array(z.string().trim().min(1).max(40)).max(40).optional(),
  defaultDeadlineMode: z.enum(['SPECIFIC_DATE', 'OPEN_UNTIL_FILLED', 'NOT_DISCLOSED']).optional(),
  adsEnabled: z.boolean().optional(),
  adsenseClientId: z.string().trim().max(80).optional(),
});

export const adsConfigUpdateSchema = z.object({
  enabled: z.boolean(),
  publisherId: z
    .string()
    .trim()
    .max(80)
    .refine((v) => !v || /^ca-pub-\d{10,20}$/.test(v), {
      message: 'Publisher ID must look like ca-pub-1234567890123456',
    }),
  unitIds: z
    .object({
      jobListInline: z.string().trim().max(80).optional().default(''),
      jobDetailMid: z.string().trim().max(80).optional().default(''),
      jobDetailBottom: z.string().trim().max(80).optional().default(''),
      resourceDetailInline: z.string().trim().max(80).optional().default(''),
      sidebarBanner: z.string().trim().max(80).optional().default(''),
    })
    .optional(),
  placements: z
    .object({
      jobListInline: z.boolean().optional(),
      jobDetailMid: z.boolean().optional(),
      jobDetailBottom: z.boolean().optional(),
      resourceDetailInline: z.boolean().optional(),
      sidebarBanner: z.boolean().optional(),
    })
    .optional(),
});

const permissionKeySchema = z.enum(ADMIN_PERMISSION_KEYS);

export const createAdminSchema = z.object({
  displayName: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Enter a valid email address').max(160),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  permissions: z.array(permissionKeySchema).optional(),
});

export const updateAdminSchema = z.object({
  displayName: z.string().trim().min(2).max(80).optional(),
  email: z.string().trim().email().max(160).optional(),
  permissions: z.array(permissionKeySchema).optional(),
  newPassword: z.string().min(8).max(128).optional().or(z.literal('')),
});

export const suspendAccountSchema = z.object({
  suspended: z.boolean(),
  reason: z.string().trim().max(300).optional(),
});

export const legalPageUpdateSchema = z.object({
  title: z.string().trim().min(2).max(140),
  bodyMarkdown: z.string().min(10).max(50000),
  isDraft: z.boolean().optional(),
});

export const bookmarkToggleSchema = z.object({
  targetType: z.enum(['job', 'resource']),
  targetId: objectIdSchema,
});
