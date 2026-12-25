import type { Request } from 'express';
import { AuditLog } from '../models/AuditLog.js';
import { logger } from '../config/logger.js';

export async function recordAuditLog(params: {
  req?: Request;
  actorId?: string;
  actorName?: string;
  actorRole?: string;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await AuditLog.create({
      actorId: params.actorId ?? params.req?.user?.id,
      actorName: params.actorName ?? params.req?.user?.displayName ?? 'System',
      actorRole: params.actorRole ?? params.req?.user?.role ?? 'SYSTEM',
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      summary: params.summary.slice(0, 400),
      metadata: params.metadata,
    });
  } catch (err) {
    logger.warn('audit_log_failed', { action: params.action, error: err });
  }
}
