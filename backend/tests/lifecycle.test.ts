import { describe, expect, it } from 'vitest';
import { computeJobLifecycle, RECENT_EXPIRED_WINDOW_MS } from '../src/services/lifecycle.js';
import { endOfDateInIST } from '../src/utils/dates.js';

describe('computeJobLifecycle', () => {
  const deadlineDateStr = '2026-06-15';
  const deadlineAt = endOfDateInIST(deadlineDateStr); // 2026-06-15T23:59:59.999+05:30

  it('marks job ACTIVE when deadline is more than 2 IST calendar days away', () => {
    const now = new Date('2026-06-12T10:00:00.000+05:30');
    const result = computeJobLifecycle(
      { editorialState: 'PUBLISHED', deadlineMode: 'SPECIFIC_DATE', deadlineAt },
      now
    );
    expect(result.status).toBe('ACTIVE');
    expect(result.daysUntilDeadline).toBe(3);
    expect(result.isApplyAllowed).toBe(true);
    expect(result.isInActiveListings).toBe(true);
    expect(result.isJobPostingSchemaEligible).toBe(true);
  });

  it('marks job CLOSING_SOON on the final 2 calendar days and on deadline day itself', () => {
    for (const [iso, expectedDays] of [
      ['2026-06-13T09:00:00.000+05:30', 2],
      ['2026-06-14T15:00:00.000+05:30', 1],
      ['2026-06-15T23:55:00.000+05:30', 0],
    ] as const) {
      const result = computeJobLifecycle(
        { editorialState: 'PUBLISHED', deadlineMode: 'SPECIFIC_DATE', deadlineAt },
        new Date(iso)
      );
      expect(result.status).toBe('CLOSING_SOON');
      expect(result.daysUntilDeadline).toBe(expectedDays);
      expect(result.isApplyAllowed).toBe(true);
      expect(result.isJobPostingSchemaEligible).toBe(true);
    }
  });

  it('marks job EXPIRED immediately after end-of-day IST deadline and disables Apply', () => {
    const justAfter = new Date(deadlineAt.getTime() + 1000);
    const result = computeJobLifecycle(
      { editorialState: 'PUBLISHED', deadlineMode: 'SPECIFIC_DATE', deadlineAt },
      justAfter
    );
    expect(result.status).toBe('EXPIRED');
    expect(result.isApplyAllowed).toBe(false);
    expect(result.isInActiveListings).toBe(false);
    expect(result.isRecentlyExpired).toBe(true);
    expect(result.isPubliclyVisible).toBe(true);
    expect(result.isJobPostingSchemaEligible).toBe(false);
  });

  it('transitions EXPIRED job to ARCHIVED after exactly 48 hours', () => {
    const before48h = new Date(deadlineAt.getTime() + RECENT_EXPIRED_WINDOW_MS - 1000);
    const at48h = new Date(deadlineAt.getTime() + RECENT_EXPIRED_WINDOW_MS);

    expect(
      computeJobLifecycle(
        { editorialState: 'PUBLISHED', deadlineMode: 'SPECIFIC_DATE', deadlineAt },
        before48h
      ).status
    ).toBe('EXPIRED');

    const archived = computeJobLifecycle(
      { editorialState: 'PUBLISHED', deadlineMode: 'SPECIFIC_DATE', deadlineAt },
      at48h
    );
    expect(archived.status).toBe('ARCHIVED');
    expect(archived.isApplyAllowed).toBe(false);
    expect(archived.isRecentlyExpired).toBe(false);
    expect(archived.isInActiveListings).toBe(false);
    expect(archived.isPubliclyVisible).toBe(true);
    expect(archived.isJobPostingSchemaEligible).toBe(false);
  });

  it('keeps OPEN_UNTIL_FILLED and NOT_DISCLOSED active unless manually expired/archived', () => {
    const now = new Date('2026-06-15T12:00:00.000+05:30');
    for (const mode of ['OPEN_UNTIL_FILLED', 'NOT_DISCLOSED'] as const) {
      const active = computeJobLifecycle({ editorialState: 'PUBLISHED', deadlineMode: mode }, now);
      expect(active.status).toBe('ACTIVE');
      expect(active.isApplyAllowed).toBe(true);

      const manuallyExpired = computeJobLifecycle(
        { editorialState: 'PUBLISHED', deadlineMode: mode, manualExpiredAt: new Date(now.getTime() - 1000) },
        now
      );
      expect(manuallyExpired.status).toBe('EXPIRED');
      expect(manuallyExpired.isApplyAllowed).toBe(false);
      expect(manuallyExpired.isJobPostingSchemaEligible).toBe(false);
    }
  });

  it('never allows apply or public visibility on DRAFT/SCHEDULED/WITHDRAWN posts', () => {
    const now = new Date();
    for (const state of ['DRAFT', 'SCHEDULED', 'WITHDRAWN'] as const) {
      const res = computeJobLifecycle(
        { editorialState: state, deadlineMode: 'NOT_DISCLOSED' },
        now
      );
      expect(res.isApplyAllowed).toBe(false);
      expect(res.isPubliclyVisible).toBe(false);
      expect(res.isJobPostingSchemaEligible).toBe(false);
    }
  });
});
