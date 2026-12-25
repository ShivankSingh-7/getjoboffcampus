import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export interface ICompany extends Document {
  name: string;
  normalizedName: string;
  slug: string;
  website?: string;
  logoAssetId?: Types.ObjectId;
  logoUrl?: string;
  summary?: string;
  verifiedSourceUrl?: string;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const companySchema = new Schema<ICompany>(
  {
    name: { type: String, required: true, trim: true, maxlength: 140 },
    normalizedName: { type: String, required: true, unique: true, lowercase: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    website: { type: String, trim: true, maxlength: 500 },
    logoAssetId: { type: Schema.Types.ObjectId, ref: 'Asset' },
    logoUrl: { type: String, trim: true, maxlength: 1000 },
    summary: { type: String, trim: true, maxlength: 1500 },
    verifiedSourceUrl: { type: String, trim: true, maxlength: 500 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

companySchema.index({ name: 'text', summary: 'text' });

export const Company: Model<ICompany> =
  mongoose.models.Company || mongoose.model<ICompany>('Company', companySchema);
