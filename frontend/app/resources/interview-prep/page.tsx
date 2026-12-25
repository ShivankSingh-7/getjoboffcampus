import type { Metadata } from 'next';
import { ResourceListingPageView } from '@/components/resources/ResourceListingPageView';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Interview Preparation',
  description: 'Technical interview questions, coding checklists, and HR prep guides.',
  alternates: { canonical: '/resources/interview-prep' },
};

export default async function InterviewPrepPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <ResourceListingPageView
      title="Interview Preparation"
      description="Frequently asked questions, system design guides, and HR prep checklists."
      basePath="/resources/interview-prep"
      category="interview-prep"
      searchParams={await searchParams}
    />
  );
}
