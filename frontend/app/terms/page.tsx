import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { serverApiGet } from '@/lib/serverApi';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Terms of Use',
  alternates: { canonical: '/terms' },
};

interface LegalPayload {
  title: string;
  bodyHtml: string;
  isDraft: boolean;
}

export default async function TermsPage() {
  const res = await serverApiGet<LegalPayload>('/public/legal/terms', { revalidate: false });
  const page = res.ok && res.data ? res.data : null;

  return (
    <section className="container-portal py-8 sm:py-12">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: page?.title || 'Terms of Use' }]} />
      <div className="mx-auto max-w-[760px] rounded-[12px] border border-border bg-surface p-6 sm:p-10 article-prose">
        {(page ? page.isDraft : true) && (
          <div className="mb-4 rounded-[8px] border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-medium text-warning">
            Draft for Owner Review — Confirm governing law and business entity details prior to launch.
          </div>
        )}
        <h1>{page?.title || 'Terms of Use'}</h1>
        {page?.bodyHtml ? (
          <div dangerouslySetInnerHTML={{ __html: page.bodyHtml }} />
        ) : (
          <p>
            By accessing Get Jobs Offcampus, you agree to use the platform solely for lawful personal job discovery and career preparation.
          </p>
        )}
      </div>
    </section>
  );
}
