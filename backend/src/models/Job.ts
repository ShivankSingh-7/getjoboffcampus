import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';
import type { DeadlineMode, EditorialState } from '../services/lifecycle.js';

export interface IJobLocation {
  city?: string;
  state?: string;
  country: string;
  label: string;
}

export interface IJobCompensation {
  disclosed: boolean;
  min?: number;
  max?: number;
  currency: string;
  frequency?: 'MONTHLY' | 'YEARLY';
  displayText?: string;
}

export interface IJobExperience {
  disclosed: boolean;
  minYears?: number;
  maxYears?: number;
}

export interface IJobMediaItem {
  assetId?: Types.ObjectId;
  url: string;
  altText: string;
  caption?: string;
  order: number;
}

export interface IJobSections {
  aboutCompany?: string;
  overview?: string;
  responsibilities?: string;
  requiredQualifications?: string;
  preferredQualifications?: string;
  selectionProcess?: string;
  additionalDetails?: string;
}

export interface IJobSeo {
  title?: string;
  description?: string;
}

export interface IJobStats {
  views: number;
  applyClicks: number;
  saveCount: number;
}

export interface IJob extends Document {
  companyId: Types.ObjectId;
  companyNameSnapshot: string;
  companyLogoSnapshot?: string;
  slug: string;
  slugAliases: string[];
  slugLocked: boolean;
  title: string;
  normalizedTitle: string;
  category: string;
  employmentType: 'full-time' | 'internship' | 'contract' | 'part-time' | 'other';
  candidateSegment: 'fresher' | 'experienced' | 'both';
  locations: IJobLocation[];
  workMode: 'remote' | 'hybrid' | 'on-site' | 'not-disclosed';
  compensation: IJobCompensation;
  qualifications: string[];
  branches: string[];
  batchYears: number[];
  experience: IJobExperience;
  skills: string[];
  otherCriteria?: string;
  sections: IJobSections;
  applyUrl?: string;
  sourceUrl?: string;
  externalRef?: string;
  deadlineMode: DeadlineMode;
  deadlineAt?: Date | null;
  deadlineDateOnly: boolean;
  timezone: string;
  verifiedAt?: Date | null;
  editorConfirmed: boolean;
  duplicateOverride: boolean;
  featuredImage?: IJobMediaItem;
  galleryImages: IJobMediaItem[];
  pinnedResourceIds: Types.ObjectId[];
  excludedResourceIds: Types.ObjectId[];
  editorialState: EditorialState;
  scheduledAt?: Date | null;
  publishedAt?: Date | null;
  manualExpiredAt?: Date | null;
  archivedAt?: Date | null;
  isFeatured: boolean;
  seo: IJobSeo;
  stats: IJobStats;
  version: number;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const locationSchema = new Schema<IJobLocation>(
  {
    city: { type: String, trim: true, maxlength: 80 },
    state: { type: String, trim: true, maxlength: 80 },
    country: { type: String, trim: true, default: 'India', maxlength: 80 },
    label: { type: String, required: true, trim: true, maxlength: 140 },
  },
  { _id: false }
);

const mediaItemSchema = new Schema<IJobMediaItem>(
  {
    assetId: { type: Schema.Types.ObjectId, ref: 'Asset' },
    url: { type: String, required: true, maxlength: 1000 },
    altText: { type: String, required: true, maxlength: 240 },
    caption: { type: String, maxlength: 300 },
    order: { type: Number, default: 0 },
  },
  { _id: false }
);

const jobSchema = new Schema<IJob>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    companyNameSnapshot: { type: String, required: true, trim: true, maxlength: 140 },
    companyLogoSnapshot: { type: String, trim: true, maxlength: 1000 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    slugAliases: { type: [String], default: [], index: true },
    slugLocked: { type: Boolean, default: false },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    normalizedTitle: { type: String, required: true, lowercase: true, trim: true },
    category: { type: String, required: true, trim: true, lowercase: true, default: 'software' },
    employmentType: {
      type: String,
      enum: ['full-time', 'internship', 'contract', 'part-time', 'other'],
      default: 'full-time',
    },
    candidateSegment: {
      type: String,
      enum: ['fresher', 'experienced', 'both'],
      default: 'fresher',
    },
    locations: { type: [locationSchema], default: [] },
    workMode: {
      type: String,
      enum: ['remote', 'hybrid', 'on-site', 'not-disclosed'],
      default: 'not-disclosed',
    },
    compensation: {
      disclosed: { type: Boolean, default: false },
      min: { type: Number, min: 0 },
      max: { type: Number, min: 0 },
      currency: { type: String, default: 'INR', maxlength: 10 },
      frequency: { type: String, enum: ['MONTHLY', 'YEARLY'] },
      displayText: { type: String, trim: true, maxlength: 120 },
    },
    qualifications: { type: [String], default: [] },
    branches: { type: [String], default: [] },
    batchYears: { type: [Number], default: [] },
    experience: {
      disclosed: { type: Boolean, default: false },
      minYears: { type: Number, min: 0, max: 50 },
      maxYears: { type: Number, min: 0, max: 50 },
    },
    skills: { type: [String], default: [] },
    otherCriteria: { type: String, trim: true, maxlength: 1000 },
    sections: {
      aboutCompany: { type: String, default: '' },
      overview: { type: String, default: '' },
      responsibilities: { type: String, default: '' },
      requiredQualifications: { type: String, default: '' },
      preferredQualifications: { type: String, default: '' },
      selectionProcess: { type: String, default: '' },
      additionalDetails: { type: String, default: '' },
    },
    applyUrl: { type: String, trim: true, maxlength: 1000 },
    sourceUrl: { type: String, trim: true, maxlength: 1000 },
    externalRef: { type: String, trim: true, maxlength: 120 },
    deadlineMode: {
      type: String,
      enum: ['SPECIFIC_DATE', 'OPEN_UNTIL_FILLED', 'NOT_DISCLOSED'],
      default: 'NOT_DISCLOSED',
    },
    deadlineAt: { type: Date, default: null },
    deadlineDateOnly: { type: Boolean, default: true },
    timezone: { type: String, default: 'Asia/Kolkata' },
    verifiedAt: { type: Date, default: null },
    editorConfirmed: { type: Boolean, default: false },
    duplicateOverride: { type: Boolean, default: false },
    featuredImage: { type: mediaItemSchema },
    galleryImages: { type: [mediaItemSchema], default: [] },
    pinnedResourceIds: [{ type: Schema.Types.ObjectId, ref: 'Resource' }],
    excludedResourceIds: [{ type: Schema.Types.ObjectId, ref: 'Resource' }],
    editorialState: {
      type: String,
      enum: ['DRAFT', 'SCHEDULED', 'PUBLISHED', 'WITHDRAWN'],
      default: 'DRAFT',
    },
    scheduledAt: { type: Date, default: null },
    publishedAt: { type: Date, default: null },
    manualExpiredAt: { type: Date, default: null },
    archivedAt: { type: Date, default: null },
    isFeatured: { type: Boolean, default: false },
    seo: {
      title: { type: String, trim: true, maxlength: 120 },
      description: { type: String, trim: true, maxlength: 320 },
    },
    stats: {
      views: { type: Number, default: 0, min: 0 },
      applyClicks: { type: Number, default: 0, min: 0 },
      saveCount: { type: Number, default: 0, min: 0 },
    },
    version: { type: Number, default: 1, min: 1 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

// Query-driven indexes
jobSchema.index({ editorialState: 1, publishedAt: -1 });
jobSchema.index({ editorialState: 1, category: 1, publishedAt: -1 });
jobSchema.index({ editorialState: 1, candidateSegment: 1, publishedAt: -1 });
jobSchema.index({ editorialState: 1, employmentType: 1, publishedAt: -1 });
jobSchema.index({ editorialState: 1, isFeatured: 1, publishedAt: -1 });
jobSchema.index({ editorialState: 1, deadlineAt: 1 });
jobSchema.index({ editorialState: 1, scheduledAt: 1 });
jobSchema.index({ skills: 1 });
jobSchema.index({ batchYears: 1 });
jobSchema.index({ companyId: 1, normalizedTitle: 1 });
jobSchema.index({ createdBy: 1, createdAt: -1 });
jobSchema.index(
  { title: 'text', companyNameSnapshot: 'text', skills: 'text', category: 'text' },
  { weights: { title: 10, companyNameSnapshot: 8, skills: 6, category: 3 } }
);

export const Job: Model<IJob> = mongoose.models.Job || mongoose.model<IJob>('Job', jobSchema);
