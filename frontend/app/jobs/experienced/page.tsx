import type { Metadata } from 'next';
import { JobListingPageView } from '@/components/jobs/JobListingPageView';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Experienced Jobs in India',
  description: 'Verified off-campus roles for early-career and experienced professionals across engineering, data, and IT.',
  alternates: { canonical: '/jobs/experienced' },
};

export default async function ExperiencedJobsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  return (
    <JobListingPageView
      title="Experienced Jobs"
      description="Opportunities for candidates with prior industry experience across software, data, and operations."
      basePath="/jobs/experienced"
      breadcrumbLabel="Experienced Jobs"
      searchParams={params}
      fixedFilters={{ segment: 'experienced' }}
      hideSegment
    />
  );
}
