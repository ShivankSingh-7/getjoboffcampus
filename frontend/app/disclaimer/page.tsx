import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { serverApiGet } from '@/lib/serverApi';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Disclaimer',
  alternates: { canonical: '/disclaimer' },
};

interface LegalPayload {
  title: string;
  bodyHtml: string;
  isDraft: boolean;
}

export default async function DisclaimerPage() {
  const res = await serverApiGet<LegalPayload>('/public/legal/disclaimer', { revalidate: false });
  const page = res.ok && res.data ? res.data : null;

  return (
    <section className="container-portal py-8 sm:py-12">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: page?.title || 'Disclaimer' }]} />
      <div className="mx-auto max-w-[760px] rounded-[12px] border border-border bg-surface p-6 sm:p-10 article-prose">
        <h1>{page?.title || 'Disclaimer'}</h1>
        {page?.bodyHtml ? (
          <div dangerouslySetInnerHTML={{ __html: page.bodyHtml }} />
        ) : (
          <p>
            Get Jobs Offcampus is an independent job discovery and career preparation platform and is not affiliated with any employer listed on this site.
          </p>
        )}
      </div>
    </section>
  );
}
