import type { Metadata } from 'next';
import { ResourceListingPageView } from '@/components/resources/ResourceListingPageView';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Cheat Sheets',
  description: 'Quick-reference cheat sheets for SQL, DSA, Git, Python, and technical interviews.',
  alternates: { canonical: '/resources/cheat-sheets' },
};

export default async function CheatSheetsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <ResourceListingPageView
      title="Cheat Sheets"
      description="Concise quick-reference sheets for SQL, DSA, Git, Python, and core CS topics."
      basePath="/resources/cheat-sheets"
      category="cheat-sheets"
      searchParams={await searchParams}
    />
  );
}
