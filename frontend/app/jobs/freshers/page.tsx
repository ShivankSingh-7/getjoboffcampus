import type { Metadata } from 'next';
import { JobListingPageView } from '@/components/jobs/JobListingPageView';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Fresher Jobs in India',
  description: 'Latest verified off-campus jobs for freshers, recent graduates, and 0–1 year candidates in India.',
  alternates: { canonical: '/jobs/freshers' },
};

export default async function FresherJobsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  return (
    <JobListingPageView
      title="Fresher Jobs"
      description="Entry-level off-campus roles and graduate trainee programs open to freshers."
      basePath="/jobs/freshers"
      breadcrumbLabel="Fresher Jobs"
      searchParams={params}
      fixedFilters={{ segment: 'fresher' }}
      hideSegment
    />
  );
}
