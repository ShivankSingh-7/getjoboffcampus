import { AnalyticsEvent, type AnalyticsEventType } from '../models/AnalyticsEvent.js';
import { sanitizeReferralSource } from './sanitize.js';
import { toDateKeyInTz } from '../utils/dates.js';
import { logger } from '../config/logger.js';

export async function recordAnalyticsEvent(params: {
  eventType: AnalyticsEventType;
  targetType?: 'job' | 'resource' | 'search';
  targetId?: string;
  targetSlug?: string;
  source?: string;
  medium?: string;
  campaign?: string;
  skill?: string;
}): Promise<void> {
  try {
    await AnalyticsEvent.create({
      eventType: params.eventType,
      targetType: params.targetType,
      targetId: params.targetId,
      targetSlug: params.targetSlug?.slice(0, 160),
      source: sanitizeReferralSource(params.source),
      medium: sanitizeReferralSource(params.medium),
      campaign: sanitizeReferralSource(params.campaign),
      skill: params.skill?.trim().toLowerCase().slice(0, 64),
      dayKey: toDateKeyInTz(new Date()),
    });
  } catch (err) {
    // Analytics must never interrupt user actions
    logger.warn('analytics_event_failed', { eventType: params.eventType, error: err });
  }
}
