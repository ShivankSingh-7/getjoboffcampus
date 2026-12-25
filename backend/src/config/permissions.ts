export const ADMIN_PERMISSION_KEYS = [
  'jobs.manage',
  'jobs.delete',
  'resources.manage',
  'resources.delete',
  'media.manage',
  'companies.manage',
  'analytics.view',
  'ads.manage',
  'reports.manage',
] as const;

export type AdminPermission = (typeof ADMIN_PERMISSION_KEYS)[number];

export interface PermissionDefinition {
  key: AdminPermission;
  label: string;
  description: string;
  group: 'Content' | 'Operations' | 'Growth';
}

export const PERMISSION_DEFINITIONS: PermissionDefinition[] = [
  {
    key: 'jobs.manage',
    label: 'Manage Jobs',
    description: 'Create, edit, preview, schedule, publish, archive, expire, and reopen job posts.',
    group: 'Content',
  },
  {
    key: 'jobs.delete',
    label: 'Delete Jobs',
    description: 'Permanently delete job posts (requires confirmation).',
    group: 'Content',
  },
  {
    key: 'resources.manage',
    label: 'Manage Study Resources',
    description: 'Create, edit, publish, unpublish, restore study resources and link them with jobs.',
    group: 'Content',
  },
  {
    key: 'resources.delete',
    label: 'Delete Study Resources',
    description: 'Permanently delete study resources (requires confirmation).',
    group: 'Content',
  },
  {
    key: 'media.manage',
    label: 'Manage Media & PDFs',
    description: 'Upload, inspect, and delete unreferenced images, PDFs, and thumbnails.',
    group: 'Content',
  },
  {
    key: 'companies.manage',
    label: 'Manage Companies',
    description: 'Create, edit, and remove unreferenced company profiles.',
    group: 'Operations',
  },
  {
    key: 'reports.manage',
    label: 'Moderate Reports',
    description: 'Review and resolve user-submitted job reports.',
    group: 'Operations',
  },
  {
    key: 'analytics.view',
    label: 'View Analytics',
    description: 'Access daily, weekly, and monthly traffic, click, download, and popularity reports.',
    group: 'Growth',
  },
  {
    key: 'ads.manage',
    label: 'Manage Advertisements',
    description: 'Enable/disable ads, update AdSense publisher/ad unit IDs and placements.',
    group: 'Growth',
  },
];

export const DEFAULT_ADMIN_PERMISSIONS: AdminPermission[] = [...ADMIN_PERMISSION_KEYS];

export const SENSITIVE_AUDIT_ACTIONS = new Set([
  'ADMIN_LOGIN',
  'ADMIN_PROVISIONED',
  'ADMIN_CREATED',
  'ADMIN_UPDATED',
  'ADMIN_PERMISSIONS_UPDATED',
  'ADMIN_SUSPENDED',
  'ADMIN_REACTIVATED',
  'ADMIN_REMOVED',
  'ADMIN_SESSION_REVOKED',
  'ADMIN_PASSWORD_CHANGE',
  'USER_SUSPENDED',
  'USER_REACTIVATED',
  'USER_REMOVED',
  'USER_SESSION_REVOKED',
  'DATA_EXPORT',
  'SETTINGS_UPDATE',
  'SOCIAL_LINKS_UPDATE',
  'LEGAL_PAGE_UPDATE',
]);

export function sanitizePermissions(input: unknown): AdminPermission[] {
  if (!Array.isArray(input)) return [];
  const allowed = new Set<string>(ADMIN_PERMISSION_KEYS);
  const seen = new Set<AdminPermission>();
  for (const item of input) {
    if (typeof item === 'string' && allowed.has(item)) {
      seen.add(item as AdminPermission);
    }
  }
  return Array.from(seen);
}

export function hasPermission(
  role: 'USER' | 'ADMIN' | 'OWNER',
  permissions: readonly string[] | undefined,
  required: AdminPermission
): boolean {
  if (role === 'OWNER') return true;
  if (role !== 'ADMIN') return false;
  return Boolean(permissions?.includes(required));
}
