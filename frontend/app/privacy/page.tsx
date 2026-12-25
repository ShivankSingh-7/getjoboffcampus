import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { serverApiGet } from '@/lib/serverApi';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  robots: { index: true, follow: true },
  alternates: { canonical: '/privacy' },
};

interface LegalPayload {
  title: string;
  bodyHtml: string;
  isDraft: boolean;
}

export default async function PrivacyPage() {
  const res = await serverApiGet<LegalPayload>('/public/legal/privacy', { revalidate: false });
  const page = res.ok && res.data ? res.data : null;

  return (
    <section className="container-portal py-8 sm:py-12">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: page?.title || 'Privacy Policy' }]} />
      <div className="mx-auto max-w-[760px] rounded-[12px] border border-border bg-surface p-6 sm:p-10 article-prose">
        {(page ? page.isDraft : true) && (
          <div className="mb-4 rounded-[8px] border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-medium text-warning">
            Draft for Owner Review — Please verify business identity, jurisdiction, and contact details before public launch.
          </div>
        )}
        <h1>{page?.title || 'Privacy Policy'}</h1>
        {page?.bodyHtml ? (
          <div dangerouslySetInnerHTML={{ __html: page.bodyHtml }} />
        ) : (
          <p>
            Get Jobs Offcampus respects your privacy. You can browse job listings, read study guides, and download PDF resources without creating an account.
          </p>
        )}
      </div>
    </section>
  );
}
