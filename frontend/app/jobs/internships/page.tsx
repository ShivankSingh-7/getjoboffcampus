import type { Metadata } from 'next';
import { JobListingPageView } from '@/components/jobs/JobListingPageView';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Internships for Students in India',
  description: 'Verified software, data, and business internships for college students and recent graduates in India.',
  alternates: { canonical: '/jobs/internships' },
};

export default async function InternshipsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  return (
    <JobListingPageView
      title="Internships"
      description="Verified paid and learning-focused internships across tech, analytics, and engineering."
      basePath="/jobs/internships"
      breadcrumbLabel="Internships"
      searchParams={params}
      fixedFilters={{ type: 'internship' }}
      hideType
    />
  );
}
