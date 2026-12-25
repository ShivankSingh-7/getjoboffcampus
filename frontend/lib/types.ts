export type EditorialState = 'DRAFT' | 'SCHEDULED' | 'PUBLISHED' | 'WITHDRAWN';
export type DeadlineMode = 'SPECIFIC_DATE' | 'OPEN_UNTIL_FILLED' | 'NOT_DISCLOSED';
export type JobLifecycleStatus = 'ACTIVE' | 'CLOSING_SOON' | 'EXPIRED' | 'ARCHIVED';
export type UserRole = 'USER' | 'ADMIN' | 'OWNER';

export type AdminPermission =
  | 'jobs.manage'
  | 'jobs.delete'
  | 'resources.manage'
  | 'resources.delete'
  | 'media.manage'
  | 'companies.manage'
  | 'analytics.view'
  | 'ads.manage'
  | 'reports.manage';

export interface PermissionDefinition {
  key: AdminPermission;
  label: string;
  description: string;
  group: 'Content' | 'Operations' | 'Growth';
}

export type ResourceCategory =
  | 'cheat-sheets'
  | 'notes'
  | 'interview-prep'
  | 'roadmaps'
  | 'free-learning';

export type ResourceFormat = 'ARTICLE' | 'PDF' | 'LINK' | 'COMBINED';
export type ResourceLevel = 'beginner' | 'intermediate' | 'advanced';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface JobLocation {
  city?: string;
  state?: string;
  country: string;
  label: string;
}

export interface JobCompensation {
  disclosed: boolean;
  min?: number;
  max?: number;
  currency: string;
  frequency?: 'MONTHLY' | 'YEARLY';
  displayText?: string;
}

export interface JobExperience {
  disclosed: boolean;
  minYears?: number;
  maxYears?: number;
}

export interface JobMediaItem {
  assetId?: string;
  url: string;
  altText: string;
  caption?: string;
  order: number;
}

export interface JobCardDTO {
  id: string;
  slug: string;
  title: string;
  company: {
    id: string;
    name: string;
    logoUrl?: string;
  };
  category: string;
  employmentType: 'full-time' | 'internship' | 'contract' | 'part-time' | 'other';
  candidateSegment: 'fresher' | 'experienced' | 'both';
  locations: JobLocation[];
  workMode: 'remote' | 'hybrid' | 'on-site' | 'not-disclosed';
  compensation: JobCompensation;
  experience: JobExperience;
  batchYears: number[];
  skills: string[];
  deadlineMode: DeadlineMode;
  deadlineAt: string | null;
  deadlineDateOnly: boolean;
  publishedAt: string | null;
  updatedAt: string;
  isFeatured: boolean;
  lifecycleStatus: JobLifecycleStatus;
  daysUntilDeadline: number | null;
  isApplyAllowed: boolean;
}

export interface ComputedLifecycle {
  status: JobLifecycleStatus;
  isApplyAllowed: boolean;
  isPubliclyVisible: boolean;
  isInActiveListings: boolean;
  isRecentlyExpired: boolean;
  isJobPostingSchemaEligible: boolean;
  daysUntilDeadline: number | null;
  expiredAt: string | null;
}

export interface JobDetailDTO extends JobCardDTO {
  qualifications: string[];
  branches: string[];
  otherCriteria: string;
  sections: {
    aboutCompany: string;
    overview: string;
    responsibilities: string;
    requiredQualifications: string;
    preferredQualifications: string;
    selectionProcess: string;
    additionalDetails: string;
  };
  plainDescription: string;
  sourceUrl: string;
  externalRef: string;
  verifiedAt: string | null;
  featuredImage: JobMediaItem | null;
  galleryImages: JobMediaItem[];
  seo: { title: string; description: string };
  lifecycle: ComputedLifecycle;
  hasApplyLink: boolean;
  // Admin fields (present only on /admin/*)
  applyUrl?: string;
  editorialState?: EditorialState;
  scheduledAt?: string | null;
  manualExpiredAt?: string | null;
  archivedAt?: string | null;
  editorConfirmed?: boolean;
  duplicateOverride?: boolean;
  slugLocked?: boolean;
  slugAliases?: string[];
  pinnedResourceIds?: string[];
  excludedResourceIds?: string[];
  stats?: { views: number; applyClicks: number; saveCount: number };
  version?: number;
  createdAt?: string;
}

export interface ResourceCardDTO {
  id: string;
  slug: string;
  title: string;
  category: ResourceCategory;
  excerpt: string;
  tags: string[];
  topic: string;
  level: ResourceLevel;
  format: ResourceFormat;
  thumbnailUrl?: string;
  hasPdf: boolean;
  pdfBytes: number | null;
  pdfFileName: string;
  authorName: string;
  publishedAt: string | null;
  updatedAt: string;
  matchedSkills?: string[];
  isManualPin?: boolean;
}

export interface ResourceDetailDTO extends ResourceCardDTO {
  bodyHtml: string;
  externalLinks: Array<{ label: string; url: string; description?: string }>;
  sourceNote: string;
  licenseNote: string;
  seo: { title: string; description: string };
  downloadUrl: string | null;
  // Admin fields
  bodyMarkdown?: string;
  editorialState?: EditorialState;
  scheduledAt?: string | null;
  pdfAssetId?: string | null;
  pdfUrl?: string | null;
  pdfPublicId?: string | null;
  pdfResourceType?: 'raw' | 'image' | null;
  thumbnailAssetId?: string | null;
  relatedResourceIds?: string[];
  stats?: { views: number; downloads: number; saveCount: number };
  version?: number;
  createdAt?: string;
}

export interface CompanyDTO {
  id: string;
  name: string;
  slug: string;
  website: string;
  logoUrl: string;
  summary: string;
  verifiedSourceUrl: string;
  jobCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserDTO {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  permissions?: AdminPermission[];
  isActive?: boolean;
  lastLoginAt?: string | null;
  emailVerified: boolean;
  preferences: {
    skills: string[];
    preferredRoles: string[];
    preferredLocations: string[];
    batchYears: number[];
    alertConsent: boolean;
  };
  createdAt: string;
}

export interface PublicSettingsDTO {
  siteName: string;
  contactEmail: string;
  socialLinks: {
    youtube: string;
    instagram: string;
    whatsapp: string;
    telegram: string;
  };
  jobCategories: string[];
  popularSkills: string[];
  adsEnabled: boolean;
  adsenseClientId: string;
  emailAlertsAvailable: boolean;
  demoMode: boolean;
}

export interface DashboardDTO {
  jobs: {
    total: number;
    drafts: number;
    scheduled: number;
    active: number;
    closingSoon: number;
    expired: number;
    archived: number;
  };
  resources: { published: number; drafts: number; total: number };
  companies: number;
  openReports: number;
  totals: { jobViews: number; applyClicks: number };
  recentJobs: Array<{
    id: string;
    title: string;
    companyName: string;
    slug: string;
    editorialState: EditorialState;
    lifecycleStatus: JobLifecycleStatus;
    updatedAt: string;
    views: number;
    applyClicks: number;
  }>;
  recentActivity: Array<{
    id: string;
    actorName: string;
    action: string;
    entityType: string;
    summary: string;
    createdAt: string;
  }>;
}
