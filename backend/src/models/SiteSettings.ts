import mongoose, { Schema, type Document, type Model } from 'mongoose';

export interface ISocialLinks {
  youtube?: string;
  instagram?: string;
  whatsapp?: string;
  telegram?: string;
}

export interface ISiteSettings extends Document {
  key: 'default';
  siteName: string;
  contactEmail?: string;
  socialLinks: ISocialLinks;
  jobCategories: string[];
  popularSkills: string[];
  defaultDeadlineMode: 'SPECIFIC_DATE' | 'OPEN_UNTIL_FILLED' | 'NOT_DISCLOSED';
  adsEnabled: boolean;
  adsenseClientId?: string;
  updatedAt: Date;
}

export const DEFAULT_SITE_SETTINGS = {
  key: 'default' as const,
  siteName: 'Get Jobs Offcampus',
  contactEmail: '',
  socialLinks: {
    whatsapp: 'https://whatsapp.com/channel/0029Vb9kAEA5vKAF0ou2zu2R',
    telegram: 'https://t.me/getjobsoffcampus',
    youtube: '',
    instagram: '',
  },
  jobCategories: ['software', 'data', 'analyst', 'it', 'electrical', 'management', 'other'],
  popularSkills: [
    'java',
    'python',
    'javascript',
    'typescript',
    'react',
    'node.js',
    'sql',
    'dsa',
    'system design',
    'aws',
    'excel',
    'power bi',
  ],
  defaultDeadlineMode: 'NOT_DISCLOSED' as const,
  adsEnabled: false,
  adsenseClientId: '',
};

const siteSettingsSchema = new Schema<ISiteSettings>(
  {
    key: { type: String, required: true, unique: true, default: 'default' },
    siteName: { type: String, default: 'Get Jobs Offcampus', maxlength: 100 },
    contactEmail: { type: String, default: '', maxlength: 160 },
    socialLinks: {
      youtube: { type: String, default: '', maxlength: 400 },
      instagram: { type: String, default: '', maxlength: 400 },
      whatsapp: { type: String, default: DEFAULT_SITE_SETTINGS.socialLinks.whatsapp, maxlength: 400 },
      telegram: { type: String, default: DEFAULT_SITE_SETTINGS.socialLinks.telegram, maxlength: 400 },
    },
    jobCategories: { type: [String], default: DEFAULT_SITE_SETTINGS.jobCategories },
    popularSkills: { type: [String], default: DEFAULT_SITE_SETTINGS.popularSkills },
    defaultDeadlineMode: {
      type: String,
      enum: ['SPECIFIC_DATE', 'OPEN_UNTIL_FILLED', 'NOT_DISCLOSED'],
      default: 'NOT_DISCLOSED',
    },
    adsEnabled: { type: Boolean, default: false },
    adsenseClientId: { type: String, default: '', maxlength: 80 },
  },
  { timestamps: true }
);

export const SiteSettings: Model<ISiteSettings> =
  mongoose.models.SiteSettings || mongoose.model<ISiteSettings>('SiteSettings', siteSettingsSchema);
