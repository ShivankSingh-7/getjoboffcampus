import type { Metadata } from 'next';
import { ResourceListingPageView } from '@/components/resources/ResourceListingPageView';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Study Resources & Career Preparation',
  description: 'Free cheat sheets, short notes, interview preparation guides, and career roadmaps for students and freshers.',
  alternates: { canonical: '/resources' },
};

export default async function ResourcesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  return (
    <ResourceListingPageView
      title="Study Resources"
      description="Original guides, quick-reference cheat sheets, PDFs, and roadmaps curated to help you prepare for interviews."
      basePath="/resources"
      searchParams={params}
    />
  );
}
