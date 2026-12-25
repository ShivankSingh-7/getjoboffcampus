import { calendarDaysUntilInIST } from '../utils/dates.js';

export type EditorialState = 'DRAFT' | 'SCHEDULED' | 'PUBLISHED' | 'WITHDRAWN';
export type DeadlineMode = 'SPECIFIC_DATE' | 'OPEN_UNTIL_FILLED' | 'NOT_DISCLOSED';
export type JobLifecycleStatus = 'ACTIVE' | 'CLOSING_SOON' | 'EXPIRED' | 'ARCHIVED';

export const CLOSING_SOON_WINDOW_DAYS = 2; // Final 2 calendar days in Asia/Kolkata (inclusive of deadline day)
export const RECENT_EXPIRED_WINDOW_MS = 48 * 60 * 60 * 1000; // 48 hours

export interface LifecycleInput {
  editorialState: EditorialState;
  deadlineMode: DeadlineMode;
  deadlineAt?: Date | string | null;
  manualExpiredAt?: Date | string | null;
  archivedAt?: Date | string | null;
}

export interface ComputedLifecycle {
  status: JobLifecycleStatus;
  isApplyAllowed: boolean;
  isPubliclyVisible: boolean;
  isInActiveListings: boolean;
  isRecentlyExpired: boolean;
  isJobPostingSchemaEligible: boolean;
  daysUntilDeadline: number | null;
  expiredAt: Date | null;
}

function toDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Deterministic job lifecycle calculation using an injectable clock (`now`).
 *
 * Rules:
 * - Only PUBLISHED posts are publicly visible; DRAFT/SCHEDULED/WITHDRAWN cannot be applied to.
 * - Manual archive immediately marks ARCHIVED.
 * - Manual expiry marks EXPIRED for 48 hours, then ARCHIVED.
 * - SPECIFIC_DATE: if now > deadlineAt -> EXPIRED for 48h after deadlineAt, then ARCHIVED.
 *   If deadline is today (0), tomorrow (1), or in 2 calendar days (2) in Asia/Kolkata -> CLOSING_SOON.
 * - OPEN_UNTIL_FILLED / NOT_DISCLOSED: ACTIVE unless manually expired or archived.
 */
export function computeJobLifecycle(input: LifecycleInput, now: Date = new Date()): ComputedLifecycle {
  const archivedAt = toDate(input.archivedAt);
  const manualExpiredAt = toDate(input.manualExpiredAt);
  const deadlineAt = toDate(input.deadlineAt);

  if (input.editorialState !== 'PUBLISHED') {
    return {
      status: archivedAt ? 'ARCHIVED' : 'EXPIRED',
      isApplyAllowed: false,
      isPubliclyVisible: false,
      isInActiveListings: false,
      isRecentlyExpired: false,
      isJobPostingSchemaEligible: false,
      daysUntilDeadline: deadlineAt ? calendarDaysUntilInIST(deadlineAt, now) : null,
      expiredAt: manualExpiredAt ?? null,
    };
  }

  // Explicit archive wins immediately
  if (archivedAt && archivedAt.getTime() <= now.getTime()) {
    return {
      status: 'ARCHIVED',
      isApplyAllowed: false,
      isPubliclyVisible: true,
      isInActiveListings: false,
      isRecentlyExpired: false,
      isJobPostingSchemaEligible: false,
      daysUntilDeadline: deadlineAt ? calendarDaysUntilInIST(deadlineAt, now) : null,
      expiredAt: manualExpiredAt ?? deadlineAt ?? archivedAt,
    };
  }

  // Determine effective expiry instant (manual expiry or passed deadline)
  let effectiveExpiredAt: Date | null = null;
  if (manualExpiredAt && manualExpiredAt.getTime() <= now.getTime()) {
    effectiveExpiredAt = manualExpiredAt;
  }
  if (input.deadlineMode === 'SPECIFIC_DATE' && deadlineAt && deadlineAt.getTime() < now.getTime()) {
    if (!effectiveExpiredAt || deadlineAt.getTime() < effectiveExpiredAt.getTime()) {
      effectiveExpiredAt = deadlineAt;
    }
  }

  if (effectiveExpiredAt) {
    const elapsedMs = now.getTime() - effectiveExpiredAt.getTime();
    const isArchived = elapsedMs >= RECENT_EXPIRED_WINDOW_MS;
    return {
      status: isArchived ? 'ARCHIVED' : 'EXPIRED',
      isApplyAllowed: false,
      isPubliclyVisible: true,
      isInActiveListings: false,
      isRecentlyExpired: !isArchived,
      isJobPostingSchemaEligible: false,
      daysUntilDeadline: deadlineAt ? calendarDaysUntilInIST(deadlineAt, now) : null,
      expiredAt: effectiveExpiredAt,
    };
  }

  // Active or closing soon
  let status: JobLifecycleStatus = 'ACTIVE';
  let daysUntilDeadline: number | null = null;

  if (input.deadlineMode === 'SPECIFIC_DATE' && deadlineAt) {
    daysUntilDeadline = calendarDaysUntilInIST(deadlineAt, now);
    if (daysUntilDeadline >= 0 && daysUntilDeadline <= CLOSING_SOON_WINDOW_DAYS) {
      status = 'CLOSING_SOON';
    }
  }

  return {
    status,
    isApplyAllowed: true,
    isPubliclyVisible: true,
    isInActiveListings: true,
    isRecentlyExpired: false,
    isJobPostingSchemaEligible: true,
    daysUntilDeadline,
    expiredAt: null,
  };
}
