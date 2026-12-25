import React from 'react';
import Link from 'next/link';
import { AlertCircle } from 'lucide-react';
import { serverApiGet } from '@/lib/serverApi';
import type { JobCardDTO, PaginationMeta } from '@/lib/types';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { JobCard } from './JobCard';
import { JobFilters, type JobFilterValues } from './JobFilters';
import { EmptyState, Pagination } from '@/components/ui/primitives';

export async function JobListingPageView({
  title,
  description,
  basePath,
  breadcrumbLabel,
  searchParams,
  fixedFilters = {},
  hideSegment = false,
  hideType = false,
}: {
  title: string;
  description: string;
  basePath: string;
  breadcrumbLabel: string;
  searchParams: Record<string, string | string[] | undefined>;
  fixedFilters?: Partial<JobFilterValues>;
  hideSegment?: boolean;
  hideType?: boolean;
}) {
  const readParam = (k: string): string => {
    const val = searchParams[k];
    return typeof val === 'string' ? val.trim() : '';
  };

  const initial: JobFilterValues = {
    q: readParam('q'),
    location: readParam('location'),
    category: readParam('category'),
    type: fixedFilters.type || readParam('type'),
    segment: fixedFilters.segment || readParam('segment'),
    workMode: readParam('workMode'),
    batch: readParam('batch'),
    skill: readParam('skill'),
    minExp: readParam('minExp'),
    maxExp: readParam('maxExp'),
    qualification: readParam('qualification'),
    branch: readParam('branch'),
    closingSoon: readParam('closingSoon'),
    status: readParam('status') || 'active',
    sort: readParam('sort') || 'newest',
  };
  const page = readParam('page') || '1';

  const query = new URLSearchParams();
  Object.entries(initial).forEach(([k, v]) => {
    if (v) query.set(k, v);
  });
  query.set('page', page);
  query.set('limit', '12');

  const res = await serverApiGet<JobCardDTO[]>(`/jobs?${query.toString()}`, { revalidate: 30 });
  const jobs = res.ok && Array.isArray(res.data) ? res.data : [];
  const pagination = (res.meta?.pagination as PaginationMeta | undefined) ?? {
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 1,
    hasNext: false,
    hasPrev: false,
  };

  return (
    <section className="container-portal py-8 sm:py-10">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: breadcrumbLabel }]} />

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] sm:text-4xl font-extrabold text-navy">{title}</h1>
          <p className="mt-1.5 text-base text-muted max-w-2xl">{description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Link
            href={`${basePath}?status=active`}
            className={`rounded-full px-3 py-1 font-medium border ${
              initial.status !== 'recent-expired'
                ? 'bg-primary text-white border-primary'
                : 'bg-surface text-muted border-border hover:text-navy'
            }`}
          >
            Active
          </Link>
          <Link
            href={`${basePath}?status=recent-expired`}
            className={`rounded-full px-3 py-1 font-medium border ${
              initial.status === 'recent-expired'
                ? 'bg-danger text-white border-danger'
                : 'bg-surface text-muted border-border hover:text-navy'
            }`}
          >
            Recently Expired (48h)
          </Link>
        </div>
      </div>

      {!res.ok && (
        <div className="mb-6 flex items-start gap-3 rounded-[12px] border border-amber-200 bg-amber-50 p-4 text-sm text-warning">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Listings are currently unavailable</p>
            <p className="mt-0.5 text-amber-800">
              {res.error?.message || 'Connect MongoDB and start the backend API to browse live openings.'}
            </p>
          </div>
        </div>
      )}

      {initial.status === 'recent-expired' && (
        <div className="mb-5 rounded-[10px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-danger">
          Showing jobs that expired within the last 48 hours. Applications are closed on these postings.
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[270px_minmax(0,1fr)]">
        <JobFilters
          basePath={basePath}
          initial={initial}
          hideSegment={hideSegment}
          hideType={hideType}
        />

        <div className="min-w-0">
          <div className="mb-4 flex items-center justify-between text-sm text-muted">
            <span>
              <strong className="text-navy">{pagination.total}</strong>{' '}
              {pagination.total === 1 ? 'opening' : 'openings'} found
            </span>
          </div>

          {jobs.length > 0 ? (
            <div className="grid grid-cols-1 gap-4">
              {jobs.map((job) => (
                <JobCard key={job.id} job={job} />
              ))}
            </div>
          ) : (
            <EmptyState
              title="No matching jobs found"
              description="Try widening your search terms, removing a filter, or switching to another category."
              action={
                <Link
                  href={basePath}
                  className="inline-flex min-h-[42px] items-center rounded-[8px] bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
                >
                  Clear Filters
                </Link>
              }
            />
          )}

          <Pagination
            pagination={pagination}
            basePath={basePath}
            searchParams={initial as Record<string, string | undefined>}
          />
        </div>
      </div>
    </section>
  );
}
