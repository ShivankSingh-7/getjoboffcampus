import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export type ReportReason = 'expired' | 'wrong_link' | 'incorrect_info' | 'suspicious' | 'other';
export type ReportStatus = 'OPEN' | 'RESOLVED' | 'DISMISSED';

export interface IReport extends Document {
  jobId?: Types.ObjectId;
  jobSlug?: string;
  reason: ReportReason;
  message: string;
  contactEmail?: string;
  status: ReportStatus;
  resolutionNote?: string;
  resolvedBy?: Types.ObjectId;
  resolvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const reportSchema = new Schema<IReport>(
  {
    jobId: { type: Schema.Types.ObjectId, ref: 'Job' },
    jobSlug: { type: String, trim: true, maxlength: 160 },
    reason: {
      type: String,
      enum: ['expired', 'wrong_link', 'incorrect_info', 'suspicious', 'other'],
      required: true,
    },
    message: { type: String, required: true, trim: true, maxlength: 1200 },
    contactEmail: { type: String, trim: true, maxlength: 160 },
    status: { type: String, enum: ['OPEN', 'RESOLVED', 'DISMISSED'], default: 'OPEN' },
    resolutionNote: { type: String, trim: true, maxlength: 600 },
    resolvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    resolvedAt: { type: Date },
  },
  { timestamps: true }
);

reportSchema.index({ status: 1, createdAt: -1 });
reportSchema.index({ jobId: 1 });

export const Report: Model<IReport> = mongoose.models.Report || mongoose.model<IReport>('Report', reportSchema);
