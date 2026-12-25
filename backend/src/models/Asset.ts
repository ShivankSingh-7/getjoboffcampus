import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export interface IAsset extends Document {
  provider: 'cloudinary' | 'local-demo';
  providerPublicId: string;
  resourceType: 'image' | 'raw';
  format: string;
  storageKey: string;
  folder: string;
  bytes: number;
  width?: number;
  height?: number;
  secureUrl: string;
  visibility: 'public' | 'private';
  deliveryType?: 'upload' | 'authenticated';
  altText?: string;
  caption?: string;
  createdBy: Types.ObjectId;
  referenceCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const assetSchema = new Schema<IAsset>(
  {
    provider: { type: String, enum: ['cloudinary', 'local-demo'], required: true },
    providerPublicId: { type: String, required: true },
    resourceType: { type: String, enum: ['image', 'raw'], required: true },
    format: { type: String, required: true },
    storageKey: { type: String, required: true, unique: true },
    folder: { type: String, required: true },
    bytes: { type: Number, required: true, min: 0 },
    width: { type: Number },
    height: { type: Number },
    secureUrl: { type: String, required: true },
    visibility: { type: String, enum: ['public', 'private'], default: 'public' },
    deliveryType: { type: String, enum: ['upload', 'authenticated'] },
    altText: { type: String, maxlength: 240 },
    caption: { type: String, maxlength: 300 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    referenceCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

assetSchema.index({ referenceCount: 1, createdAt: 1 });
assetSchema.index({ createdBy: 1, createdAt: -1 });
assetSchema.index({ providerPublicId: 1 });

export const Asset: Model<IAsset> = mongoose.models.Asset || mongoose.model<IAsset>('Asset', assetSchema);
