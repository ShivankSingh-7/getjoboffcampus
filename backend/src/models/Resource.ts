import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';
import type { EditorialState } from '../services/lifecycle.js';

export type ResourceCategory =
  | 'cheat-sheets'
  | 'notes'
  | 'interview-prep'
  | 'roadmaps'
  | 'free-learning';

export type ResourceFormat = 'ARTICLE' | 'PDF' | 'LINK' | 'COMBINED';
export type ResourceLevel = 'beginner' | 'intermediate' | 'advanced';

export interface IExternalLinkItem {
  label: string;
  url: string;
  description?: string;
}

export interface IResource extends Document {
  slug: string;
  title: string;
  category: ResourceCategory;
  excerpt: string;
  bodyMarkdown: string;
  bodyHtml: string;
  tags: string[];
  topic?: string;
  level: ResourceLevel;
  format: ResourceFormat;
  thumbnailAssetId?: Types.ObjectId;
  thumbnailUrl?: string;
  pdfAssetId?: Types.ObjectId;
  pdfUrl?: string;
  pdfPublicId?: string;
  pdfResourceType?: 'raw' | 'image';
  pdfBytes?: number;
  pdfFileName?: string;
  externalLinks: IExternalLinkItem[];
  authorName: string;
  sourceNote?: string;
  licenseNote?: string;
  editorialState: EditorialState;
  scheduledAt?: Date | null;
  publishedAt?: Date | null;
  relatedResourceIds: Types.ObjectId[];
  seo: {
    title?: string;
    description?: string;
  };
  stats: {
    views: number;
    downloads: number;
    saveCount: number;
  };
  version: number;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const externalLinkSchema = new Schema<IExternalLinkItem>(
  {
    label: { type: String, required: true, trim: true, maxlength: 120 },
    url: { type: String, required: true, trim: true, maxlength: 1000 },
    description: { type: String, trim: true, maxlength: 240 },
  },
  { _id: false }
);

const resourceSchema = new Schema<IResource>(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    category: {
      type: String,
      enum: ['cheat-sheets', 'notes', 'interview-prep', 'roadmaps', 'free-learning'],
      required: true,
    },
    excerpt: { type: String, required: true, trim: true, maxlength: 400 },
    bodyMarkdown: { type: String, default: '' },
    bodyHtml: { type: String, default: '' },
    tags: { type: [String], default: [] },
    topic: { type: String, trim: true, maxlength: 80 },
    level: { type: String, enum: ['beginner', 'intermediate', 'advanced'], default: 'beginner' },
    format: { type: String, enum: ['ARTICLE', 'PDF', 'LINK', 'COMBINED'], default: 'ARTICLE' },
    thumbnailAssetId: { type: Schema.Types.ObjectId, ref: 'Asset' },
    thumbnailUrl: { type: String, trim: true, maxlength: 1000 },
    pdfAssetId: { type: Schema.Types.ObjectId, ref: 'Asset' },
    pdfUrl: { type: String, trim: true, maxlength: 1000 },
    pdfPublicId: { type: String, trim: true, maxlength: 400 },
    pdfResourceType: { type: String, enum: ['raw', 'image'] },
    pdfBytes: { type: Number, min: 0 },
    pdfFileName: { type: String, trim: true, maxlength: 160 },
    externalLinks: { type: [externalLinkSchema], default: [] },
    authorName: { type: String, default: 'Editorial Team', trim: true, maxlength: 80 },
    sourceNote: { type: String, trim: true, maxlength: 400 },
    licenseNote: { type: String, trim: true, maxlength: 400 },
    editorialState: {
      type: String,
      enum: ['DRAFT', 'SCHEDULED', 'PUBLISHED', 'WITHDRAWN'],
      default: 'DRAFT',
    },
    scheduledAt: { type: Date, default: null },
    publishedAt: { type: Date, default: null },
    relatedResourceIds: [{ type: Schema.Types.ObjectId, ref: 'Resource' }],
    seo: {
      title: { type: String, trim: true, maxlength: 120 },
      description: { type: String, trim: true, maxlength: 320 },
    },
    stats: {
      views: { type: Number, default: 0, min: 0 },
      downloads: { type: Number, default: 0, min: 0 },
      saveCount: { type: Number, default: 0, min: 0 },
    },
    version: { type: Number, default: 1, min: 1 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

resourceSchema.index({ editorialState: 1, publishedAt: -1 });
resourceSchema.index({ editorialState: 1, category: 1, publishedAt: -1 });
resourceSchema.index({ tags: 1 });
resourceSchema.index({ editorialState: 1, scheduledAt: 1 });
resourceSchema.index(
  { title: 'text', excerpt: 'text', tags: 'text', topic: 'text' },
  { weights: { title: 10, tags: 8, topic: 5, excerpt: 3 } }
);

export const Resource: Model<IResource> =
  mongoose.models.Resource || mongoose.model<IResource>('Resource', resourceSchema);
