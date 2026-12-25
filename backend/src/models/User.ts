import mongoose, { Schema, type Document, type Model } from 'mongoose';
import type { UserRole } from '../services/auth.js';
import {
  ADMIN_PERMISSION_KEYS,
  DEFAULT_ADMIN_PERMISSIONS,
  type AdminPermission,
} from '../config/permissions.js';

export interface IUserPreferences {
  skills: string[];
  preferredRoles: string[];
  preferredLocations: string[];
  batchYears: number[];
  alertConsent: boolean;
}

export interface IUser extends Document {
  email: string;
  normalizedEmail: string;
  passwordHash: string;
  displayName: string;
  role: UserRole;
  permissions: AdminPermission[];
  tokenVersion: number;
  isActive: boolean;
  suspendedAt?: Date | null;
  suspendedReason?: string;
  emailVerified: boolean;
  preferences: IUserPreferences;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    email: { type: String, required: true, trim: true },
    normalizedEmail: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    displayName: { type: String, required: true, trim: true, maxlength: 80 },
    role: { type: String, enum: ['USER', 'ADMIN', 'OWNER'], default: 'USER', required: true },
    permissions: {
      type: [String],
      enum: [...ADMIN_PERMISSION_KEYS],
      default: function (this: IUser) {
        return this.role === 'ADMIN' ? [...DEFAULT_ADMIN_PERMISSIONS] : [];
      },
    },
    tokenVersion: { type: Number, default: 1, min: 1 },
    isActive: { type: Boolean, default: true },
    suspendedAt: { type: Date, default: null },
    suspendedReason: { type: String, trim: true, maxlength: 300, default: '' },
    emailVerified: { type: Boolean, default: false },
    preferences: {
      skills: { type: [String], default: [] },
      preferredRoles: { type: [String], default: [] },
      preferredLocations: { type: [String], default: [] },
      batchYears: { type: [Number], default: [] },
      alertConsent: { type: Boolean, default: false },
    },
    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

userSchema.index({ role: 1, isActive: 1 });

export const User: Model<IUser> = mongoose.models.User || mongoose.model<IUser>('User', userSchema);
