import type { Metadata } from 'next';
import { Search } from 'lucide-react';
import { serverApiGet } from '@/lib/serverApi';
import type { JobCardDTO, ResourceCardDTO } from '@/lib/types';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { JobCard } from '@/components/jobs/JobCard';
import { ResourceCard } from '@/components/resources/ResourceCard';
import { EmptyState } from '@/components/ui/primitives';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Search Jobs & Study Resources',
  robots: { index: false, follow: true },
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = '' } = await searchParams;
  const trimmed = q.trim();

  const res = trimmed
    ? await serverApiGet<{ query: string; jobs: JobCardDTO[]; resources: ResourceCardDTO[] }>(
        `/search?q=${encodeURIComponent(trimmed)}`,
        { revalidate: 0 }
      )
    : null;

  const jobs = res?.ok && res.data ? res.data.jobs : [];
  const resources = res?.ok && res.data ? res.data.resources : [];

  return (
    <section className="container-portal py-8 sm:py-10">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Search' }]} />
      <h1 className="text-[28px] sm:text-4xl font-extrabold text-navy">Search</h1>

      <form action="/search" method="GET" className="mt-4 flex flex-col gap-2 sm:flex-row max-w-2xl">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            name="q"
            defaultValue={trimmed}
            placeholder="Search roles, companies, skills, or resources..."
            aria-label="Global search"
            className="min-h-[46px] w-full rounded-[8px] border border-border bg-surface pl-10 pr-3 text-sm text-navy"
          />
        </div>
        <button
          type="submit"
          className="min-h-[46px] rounded-[8px] bg-primary px-6 text-sm font-semibold text-white hover:bg-primary-hover cursor-pointer"
        >
          Search
        </button>
      </form>

      {!trimmed ? (
        <div className="mt-8">
          <EmptyState
            title="Start your search"
            description="Enter a role title, company name, or skill like SQL, React, Python, or DSA."
          />
        </div>
      ) : (
        <div className="mt-8 space-y-10">
          <div>
            <h2 className="mb-4 text-xl font-bold text-navy">
              Matching Jobs ({jobs.length})
            </h2>
            {jobs.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {jobs.map((j) => (
                  <JobCard key={j.id} job={j} />
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted">No active jobs matched &ldquo;{trimmed}&rdquo;.</p>
            )}
          </div>

          <div>
            <h2 className="mb-4 text-xl font-bold text-navy">
              Matching Study Resources ({resources.length})
            </h2>
            {resources.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {resources.map((r) => (
                  <ResourceCard key={r.id} resource={r} />
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted">
                No study resources matched &ldquo;{trimmed}&rdquo;.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
