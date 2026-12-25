import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export type AnalyticsEventType =
  | 'job_view'
  | 'job_apply_click'
  | 'resource_view'
  | 'resource_download_click'
  | 'search_query'
  | 'prepare_popup_open'
  | 'prepare_popup_continue';

export interface IAnalyticsEvent extends Document {
  eventType: AnalyticsEventType;
  targetType?: 'job' | 'resource' | 'search';
  targetId?: Types.ObjectId;
  targetSlug?: string;
  source?: string;
  medium?: string;
  campaign?: string;
  skill?: string;
  dayKey: string; // YYYY-MM-DD in Asia/Kolkata
  createdAt: Date;
}

const analyticsEventSchema = new Schema<IAnalyticsEvent>(
  {
    eventType: {
      type: String,
      enum: [
        'job_view',
        'job_apply_click',
        'resource_view',
        'resource_download_click',
        'search_query',
        'prepare_popup_open',
        'prepare_popup_continue',
      ],
      required: true,
    },
    targetType: { type: String, enum: ['job', 'resource', 'search'] },
    targetId: { type: Schema.Types.ObjectId },
    targetSlug: { type: String, maxlength: 160 },
    source: { type: String, maxlength: 64 },
    medium: { type: String, maxlength: 48 },
    campaign: { type: String, maxlength: 64 },
    skill: { type: String, maxlength: 64 },
    dayKey: { type: String, required: true, index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

analyticsEventSchema.index({ eventType: 1, dayKey: -1 });
analyticsEventSchema.index({ targetType: 1, targetId: 1, dayKey: -1 });
// Retain raw analytics events for 180 days (data minimization)
analyticsEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: 180 * 24 * 60 * 60 });

export const AnalyticsEvent: Model<IAnalyticsEvent> =
  mongoose.models.AnalyticsEvent || mongoose.model<IAnalyticsEvent>('AnalyticsEvent', analyticsEventSchema);
