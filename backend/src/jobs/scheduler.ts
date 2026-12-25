import { Asset, Job, Resource } from '../models/index.js';
import { isDatabaseConnected } from '../config/db.js';
import { logger } from '../config/logger.js';
import { env } from '../config/env.js';
import { RECENT_EXPIRED_WINDOW_MS } from '../services/lifecycle.js';
import { recordAuditLog } from '../services/audit.js';

let timer: NodeJS.Timeout | null = null;
let running = false;

/**
 * Idempotent maintenance worker:
 * 1. Publishes SCHEDULED jobs whose scheduledAt <= now.
 * 2. Publishes SCHEDULED resources whose scheduledAt <= now and marks attached PDFs public.
 * 3. Persists archivedAt for jobs expired >= 48 hours ago (read paths also compute live!).
 */
export async function runScheduledMaintenance(now: Date = new Date()): Promise<{
  publishedJobs: number;
  publishedResources: number;
  archivedJobs: number;
}> {
  if (!isDatabaseConnected() || running) {
    return { publishedJobs: 0, publishedResources: 0, archivedJobs: 0 };
  }

  running = true;
  let publishedJobs = 0;
  let publishedResources = 0;
  let archivedJobs = 0;

  try {
    // 1. Scheduled jobs -> Published (atomic per document)
    const dueJobs = await Job.find({
      editorialState: 'SCHEDULED',
      scheduledAt: { $lte: now },
    }).limit(25);

    for (const job of dueJobs) {
      const updated = await Job.findOneAndUpdate(
        { _id: job._id, editorialState: 'SCHEDULED' },
        {
          $set: {
            editorialState: 'PUBLISHED',
            publishedAt: job.publishedAt ?? now,
            scheduledAt: null,
            slugLocked: true,
          },
          $inc: { version: 1 },
        },
        { new: true }
      );
      if (updated) {
        publishedJobs++;
        await recordAuditLog({
          action: 'JOB_SCHEDULED_PUBLISH',
          entityType: 'job',
          entityId: String(updated._id),
          summary: `Auto-published scheduled job "${updated.title}"`,
        });
      }
    }

    // 2. Scheduled resources -> Published
    const dueResources = await Resource.find({
      editorialState: 'SCHEDULED',
      scheduledAt: { $lte: now },
    }).limit(25);

    for (const resource of dueResources) {
      const updated = await Resource.findOneAndUpdate(
        { _id: resource._id, editorialState: 'SCHEDULED' },
        {
          $set: {
            editorialState: 'PUBLISHED',
            publishedAt: resource.publishedAt ?? now,
            scheduledAt: null,
          },
          $inc: { version: 1 },
        },
        { new: true }
      );
      if (updated) {
        publishedResources++;
        if (updated.pdfAssetId) {
          await Asset.updateOne(
            { _id: updated.pdfAssetId },
            { $set: { visibility: 'public' } }
          ).catch(() => undefined);
        }
        await recordAuditLog({
          action: 'RESOURCE_SCHEDULED_PUBLISH',
          entityType: 'resource',
          entityId: String(updated._id),
          summary: `Auto-published scheduled resource "${updated.title}"`,
        });
      }
    }

    // 3. Archive jobs expired more than 48 hours ago
    const archiveCutoff = new Date(now.getTime() - RECENT_EXPIRED_WINDOW_MS);
    const archiveResult = await Job.updateMany(
      {
        editorialState: 'PUBLISHED',
        $or: [{ archivedAt: null }, { archivedAt: { $exists: false } }],
        $and: [
          {
            $or: [
              { manualExpiredAt: { $lte: archiveCutoff } },
              { deadlineMode: 'SPECIFIC_DATE', deadlineAt: { $lte: archiveCutoff } },
            ],
          },
        ],
      },
      { $set: { archivedAt: now } }
    );
    archivedJobs = archiveResult.modifiedCount ?? 0;
  } catch (err) {
    logger.error('scheduler_error', { error: err });
  } finally {
    running = false;
  }

  return { publishedJobs, publishedResources, archivedJobs };
}

export function startScheduler(): void {
  if (!env.ENABLE_SCHEDULER || timer) return;
  timer = setInterval(() => {
    void runScheduledMaintenance();
  }, env.SCHEDULER_INTERVAL_MS);
  timer.unref();
  logger.info('Scheduler started', { intervalMs: env.SCHEDULER_INTERVAL_MS });
}

export function stopScheduler(): void {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}
