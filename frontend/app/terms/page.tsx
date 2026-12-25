import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';

export const metadata: Metadata = {
  title: 'Terms of Use (Draft)',
  alternates: { canonical: '/terms' },
};

export default function TermsPage() {
  return (
    <section className="container-portal py-8 sm:py-12">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Terms of Use' }]} />
      <div className="mx-auto max-w-[760px] rounded-[12px] border border-border bg-surface p-6 sm:p-10 article-prose">
        <div className="mb-4 rounded-[8px] border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-medium text-warning">
          Draft for Owner Review — Confirm governing law and business entity details prior to launch.
        </div>
        <h1>Terms of Use</h1>
        <p>
          By accessing Get Jobs Offcampus, you agree to use the platform solely for lawful personal job discovery and career preparation.
        </p>
        <h2>Job Listings &amp; External Links</h2>
        <p>
          We summarize publicly posted openings and link directly to official employer portals. Employers may modify deadlines, eligibility, or role availability at any time without notice. You are responsible for verifying all details on the official recruitment page before applying.
        </p>
        <h2>Study Resources</h2>
        <p>
          Study notes, cheat sheets, and roadmaps are provided for educational purposes. Do not redistribute content commercially without permission or claim affiliation with Get Jobs Offcampus.
        </p>
        <h2>Acceptable Use</h2>
        <p>
          You must not attempt unauthorized access to admin routes, abuse API rate limits, submit false job reports, or scrape private account endpoints.
        </p>
      </div>
    </section>
  );
}
