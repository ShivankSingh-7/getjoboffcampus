import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';

export const metadata: Metadata = {
  title: 'Disclaimer',
  alternates: { canonical: '/disclaimer' },
};

export default function DisclaimerPage() {
  return (
    <section className="container-portal py-8 sm:py-12">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Disclaimer' }]} />
      <div className="mx-auto max-w-[760px] rounded-[12px] border border-border bg-surface p-6 sm:p-10 article-prose">
        <h1>Disclaimer</h1>
        <p>
          Get Jobs Offcampus is an independent job discovery and career preparation platform. We are <strong>not affiliated with, endorsed by, or acting on behalf of</strong> any company, recruiter, or university listed on this site.
        </p>
        <p>
          All company names, logos, and trademarks belong to their respective owners and are used solely to identify publicly posted career opportunities.
        </p>
        <p>
          <strong>Important safety notice:</strong> Genuine employers do not ask candidates for registration fees, security deposits, or bank OTPs during hiring. If you notice any suspicious listing, please flag it immediately via our Report a Job page.
        </p>
      </div>
    </section>
  );
}
