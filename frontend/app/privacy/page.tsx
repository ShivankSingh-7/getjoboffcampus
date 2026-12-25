import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';

export const metadata: Metadata = {
  title: 'Privacy Policy (Draft)',
  robots: { index: true, follow: true },
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
  return (
    <section className="container-portal py-8 sm:py-12">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Privacy Policy' }]} />
      <div className="mx-auto max-w-[760px] rounded-[12px] border border-border bg-surface p-6 sm:p-10 article-prose">
        <div className="mb-4 rounded-[8px] border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-medium text-warning">
          Draft for Owner Review — Please verify business identity, jurisdiction, and contact details before public launch.
        </div>
        <h1>Privacy Policy</h1>
        <p>
          Get Jobs Offcampus respects your privacy. You can browse job listings, read study guides, and download PDF resources without creating an account.
        </p>
        <h2>Data We Collect</h2>
        <ul>
          <li>
            <strong>Optional accounts:</strong> If you register, we store your display name, email address, securely hashed password, saved bookmarks, and job preferences.
          </li>
          <li>
            <strong>Essential cookies:</strong> We use HttpOnly cookies strictly for authentication sessions and a CSRF protection cookie for state-changing requests.
          </li>
          <li>
            <strong>Aggregate analytics:</strong> We record minimal aggregate counters (such as job views, outbound apply clicks, resource download clicks, and sanitized referral domains). Raw analytics events expire automatically after 180 days.
          </li>
          <li>
            <strong>Job reports:</strong> When you report a listing, we store the reason, message, and optional email address for editorial moderation.
          </li>
        </ul>
        <h2>Advertising</h2>
        <p>
          Advertising (such as Google AdSense) is currently disabled. If enabled in the future, this policy will be updated with applicable consent and cookie disclosures.
        </p>
        <h2>Your Rights &amp; Data Deletion</h2>
        <p>
          Signed-in users can update preferences, revoke active sessions, or permanently delete their account and saved bookmarks directly from the Account page.
        </p>
      </div>
    </section>
  );
}
