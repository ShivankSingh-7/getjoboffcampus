import type { AdminPermission, UserDTO } from './types';

export function hasAdminPermission(
  user: UserDTO | null | undefined,
  permission: AdminPermission
): boolean {
  if (!user) return false;
  if (user.role === 'OWNER') return true;
  if (user.role !== 'ADMIN') return false;
  return Boolean(user.permissions?.includes(permission));
}

export function isOwner(user: UserDTO | null | undefined): boolean {
  return Boolean(user && user.role === 'OWNER');
}
