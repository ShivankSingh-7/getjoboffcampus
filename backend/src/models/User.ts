import mongoose, { Schema, type Document, type Model } from 'mongoose';
import type { UserRole } from '../services/auth.js';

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
  isActive: boolean;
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
    isActive: { type: Boolean, default: true },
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
