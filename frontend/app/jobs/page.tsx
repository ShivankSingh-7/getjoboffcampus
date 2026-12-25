import type { Metadata } from 'next';
import { JobListingPageView } from '@/components/jobs/JobListingPageView';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'All Off-Campus Jobs',
  description: 'Browse verified active off-campus jobs across India for freshers, interns, and experienced professionals.',
  alternates: { canonical: '/jobs' },
};

export default async function JobsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  return (
    <JobListingPageView
      title="All Off-Campus Jobs"
      description="Filter verified active openings by role, company, location, work mode, batch year, and skills."
      basePath="/jobs"
      breadcrumbLabel="Jobs"
      searchParams={params}
    />
  );
}
