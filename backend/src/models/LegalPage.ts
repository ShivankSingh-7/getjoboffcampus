import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export type LegalPageSlug = 'privacy' | 'terms' | 'disclaimer';

export interface ILegalPage extends Document {
  slug: LegalPageSlug;
  title: string;
  bodyMarkdown: string;
  bodyHtml: string;
  isDraft: boolean;
  updatedBy?: Types.ObjectId;
  updatedAt: Date;
  createdAt: Date;
}

export const LEGAL_PAGE_SLUGS: LegalPageSlug[] = ['privacy', 'terms', 'disclaimer'];

export const DEFAULT_LEGAL_PAGES: Record<LegalPageSlug, { title: string; bodyMarkdown: string; isDraft: boolean }> = {
  privacy: {
    title: 'Privacy Policy',
    isDraft: true,
    bodyMarkdown: `Get Jobs Offcampus respects your privacy. You can browse job listings, read study guides, and download PDF resources without creating an account.

## Data We Collect
- **Optional accounts:** If you register, we store your display name, email address, securely hashed password, saved bookmarks, and job preferences.
- **Essential cookies:** We use HttpOnly cookies strictly for authentication sessions and a CSRF protection cookie for state-changing requests.
- **Aggregate analytics:** We record minimal aggregate counters (such as job views, outbound apply clicks, resource download clicks, and sanitized referral domains). Raw analytics events expire automatically after 180 days.
- **Job reports:** When you report a listing, we store the reason, message, and optional email address for editorial moderation.

## Advertising
Advertising (such as Google AdSense) is currently disabled. If enabled in the future, this policy will be updated with applicable consent and cookie disclosures.

## Your Rights & Data Deletion
Signed-in users can update preferences, revoke active sessions, or permanently delete their account and saved bookmarks directly from the Account page.`,
  },
  terms: {
    title: 'Terms of Use',
    isDraft: true,
    bodyMarkdown: `By accessing Get Jobs Offcampus, you agree to use the platform solely for lawful personal job discovery and career preparation.

## Job Listings & External Links
We summarize publicly posted openings and link directly to official employer portals. Employers may modify deadlines, eligibility, or role availability at any time without notice. You are responsible for verifying all details on the official recruitment page before applying.

## Study Resources
Study notes, cheat sheets, and roadmaps are provided for educational purposes. Do not redistribute content commercially without permission or claim affiliation with Get Jobs Offcampus.

## Acceptable Use
You must not attempt unauthorized access to admin routes, abuse API rate limits, submit false job reports, or scrape private account endpoints.`,
  },
  disclaimer: {
    title: 'Disclaimer',
    isDraft: false,
    bodyMarkdown: `Get Jobs Offcampus is an independent job discovery and career preparation platform. We are **not affiliated with, endorsed by, or acting on behalf of** any company, recruiter, or university listed on this site.

All company names, logos, and trademarks belong to their respective owners and are used solely to identify publicly posted career opportunities.

**Important safety notice:** Genuine employers do not ask candidates for registration fees, security deposits, or bank OTPs during hiring. If you notice any suspicious listing, please flag it immediately via our Report a Job page.`,
  },
};

const legalPageSchema = new Schema<ILegalPage>(
  {
    slug: { type: String, enum: LEGAL_PAGE_SLUGS, required: true, unique: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    bodyMarkdown: { type: String, required: true, default: '' },
    bodyHtml: { type: String, required: true, default: '' },
    isDraft: { type: Boolean, default: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const LegalPage: Model<ILegalPage> =
  mongoose.models.LegalPage || mongoose.model<ILegalPage>('LegalPage', legalPageSchema);
