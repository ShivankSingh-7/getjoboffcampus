import type { Metadata } from 'next';
import { ResourceListingPageView } from '@/components/resources/ResourceListingPageView';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Free Learning Resources',
  description: 'Curated official documentation, open courses, and verified free practice links.',
  alternates: { canonical: '/resources/free-learning' },
};

export default async function FreeLearningPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <ResourceListingPageView
      title="Free Learning Resources"
      description="Curated official documentation, open courses, and verified free practice links."
      basePath="/resources/free-learning"
      category="free-learning"
      searchParams={await searchParams}
    />
  );
}
