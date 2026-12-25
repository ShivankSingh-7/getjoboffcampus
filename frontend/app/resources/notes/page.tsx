import type { Metadata } from 'next';
import { ResourceListingPageView } from '@/components/resources/ResourceListingPageView';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Short Notes',
  description: 'Crisp revision notes built for fast placement and technical interview preparation.',
  alternates: { canonical: '/resources/notes' },
};

export default async function NotesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <ResourceListingPageView
      title="Short Notes"
      description="Crisp revision notes built for fast placement and technical round prep."
      basePath="/resources/notes"
      category="notes"
      searchParams={await searchParams}
    />
  );
}
