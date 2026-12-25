import type { Metadata } from 'next';
import { ResourceListingPageView } from '@/components/resources/ResourceListingPageView';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Career Roadmaps',
  description: 'Step-by-step career roadmaps for software engineering, data, frontend, and backend roles.',
  alternates: { canonical: '/resources/roadmaps' },
};

export default async function RoadmapsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <ResourceListingPageView
      title="Career Roadmaps"
      description="Step-by-step learning paths for SDE, Data Analyst, Frontend, and Backend roles."
      basePath="/resources/roadmaps"
      category="roadmaps"
      searchParams={await searchParams}
    />
  );
}
