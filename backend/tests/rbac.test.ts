import { describe, expect, it } from 'vitest';
import {
  ADMIN_PERMISSION_KEYS,
  DEFAULT_ADMIN_PERMISSIONS,
  hasPermission,
  sanitizePermissions,
  SENSITIVE_AUDIT_ACTIONS,
} from '../src/config/permissions.js';

describe('RBAC permission helpers', () => {
  it('grants OWNER unrestricted access to every permission regardless of array', () => {
    for (const perm of ADMIN_PERMISSION_KEYS) {
      expect(hasPermission('OWNER', [], perm)).toBe(true);
      expect(hasPermission('OWNER', undefined, perm)).toBe(true);
    }
  });

  it('denies USER all admin permissions even if array is tampered with', () => {
    for (const perm of ADMIN_PERMISSION_KEYS) {
      expect(hasPermission('USER', [...ADMIN_PERMISSION_KEYS], perm)).toBe(false);
    }
  });

  it('grants ADMIN strictly the permissions explicitly assigned', () => {
    expect(hasPermission('ADMIN', ['jobs.manage', 'analytics.view'], 'jobs.manage')).toBe(true);
    expect(hasPermission('ADMIN', ['jobs.manage', 'analytics.view'], 'analytics.view')).toBe(true);
    expect(hasPermission('ADMIN', ['jobs.manage', 'analytics.view'], 'jobs.delete')).toBe(false);
    expect(hasPermission('ADMIN', ['jobs.manage', 'analytics.view'], 'ads.manage')).toBe(false);
    expect(hasPermission('ADMIN', [], 'jobs.manage')).toBe(false);
  });

  it('sanitizes unknown or owner-only strings out of admin permissions', () => {
    const cleaned = sanitizePermissions([
      'jobs.manage',
      'jobs.manage',
      'owner.all',
      'team.delete',
      '__proto__',
      'ads.manage',
    ]);
    expect(cleaned).toEqual(['jobs.manage', 'ads.manage']);
  });

  it('includes all standard admin keys in DEFAULT_ADMIN_PERMISSIONS', () => {
    expect(DEFAULT_ADMIN_PERMISSIONS).toEqual([...ADMIN_PERMISSION_KEYS]);
    expect(SENSITIVE_AUDIT_ACTIONS.has('ADMIN_PERMISSIONS_UPDATED')).toBe(true);
    expect(SENSITIVE_AUDIT_ACTIONS.has('DATA_EXPORT')).toBe(true);
  });
});
