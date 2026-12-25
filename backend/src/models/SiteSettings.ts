import mongoose, { Schema, type Document, type Model } from 'mongoose';

export interface ISocialLinks {
  youtube?: string;
  instagram?: string;
  whatsapp?: string;
  telegram?: string;
}

export interface IAdPlacements {
  jobListInline: boolean;
  jobDetailMid: boolean;
  jobDetailBottom: boolean;
  resourceDetailInline: boolean;
  sidebarBanner: boolean;
}

export interface IAdUnitIds {
  jobListInline?: string;
  jobDetailMid?: string;
  jobDetailBottom?: string;
  resourceDetailInline?: string;
  sidebarBanner?: string;
}

export interface IAdsConfig {
  enabled: boolean;
  publisherId: string;
  unitIds: IAdUnitIds;
  placements: IAdPlacements;
  reportingConnected: boolean;
  updatedAt?: Date;
}

export interface ISiteSettings extends Document {
  key: 'default';
  siteName: string;
  tagline?: string;
  contactEmail?: string;
  socialLinks: ISocialLinks;
  jobCategories: string[];
  popularSkills: string[];
  defaultDeadlineMode: 'SPECIFIC_DATE' | 'OPEN_UNTIL_FILLED' | 'NOT_DISCLOSED';
  adsEnabled: boolean;
  adsenseClientId?: string;
  adsConfig: IAdsConfig;
  updatedAt: Date;
}

export const DEFAULT_ADS_CONFIG: IAdsConfig = {
  enabled: false,
  publisherId: '',
  unitIds: {
    jobListInline: '',
    jobDetailMid: '',
    jobDetailBottom: '',
    resourceDetailInline: '',
    sidebarBanner: '',
  },
  placements: {
    jobListInline: false,
    jobDetailMid: false,
    jobDetailBottom: false,
    resourceDetailInline: false,
    sidebarBanner: false,
  },
  reportingConnected: false,
};

export const DEFAULT_SITE_SETTINGS = {
  key: 'default' as const,
  siteName: 'Get Jobs Offcampus',
  tagline: 'Verified off-campus jobs & career preparation',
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
  adsConfig: DEFAULT_ADS_CONFIG,
};

const siteSettingsSchema = new Schema<ISiteSettings>(
  {
    key: { type: String, required: true, unique: true, default: 'default' },
    siteName: { type: String, default: 'Get Jobs Offcampus', maxlength: 100 },
    tagline: { type: String, default: 'Verified off-campus jobs & career preparation', maxlength: 200 },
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
    adsConfig: {
      enabled: { type: Boolean, default: false },
      publisherId: { type: String, default: '', maxlength: 80 },
      unitIds: {
        jobListInline: { type: String, default: '', maxlength: 80 },
        jobDetailMid: { type: String, default: '', maxlength: 80 },
        jobDetailBottom: { type: String, default: '', maxlength: 80 },
        resourceDetailInline: { type: String, default: '', maxlength: 80 },
        sidebarBanner: { type: String, default: '', maxlength: 80 },
      },
      placements: {
        jobListInline: { type: Boolean, default: false },
        jobDetailMid: { type: Boolean, default: false },
        jobDetailBottom: { type: Boolean, default: false },
        resourceDetailInline: { type: Boolean, default: false },
        sidebarBanner: { type: Boolean, default: false },
      },
      reportingConnected: { type: Boolean, default: false },
      updatedAt: { type: Date },
    },
  },
  { timestamps: true }
);

export const SiteSettings: Model<ISiteSettings> =
  mongoose.models.SiteSettings || mongoose.model<ISiteSettings>('SiteSettings', siteSettingsSchema);
