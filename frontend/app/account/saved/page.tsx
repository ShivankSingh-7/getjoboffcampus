'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/providers/AuthProvider';
import { apiFetch } from '@/lib/api';
import type { JobCardDTO, ResourceCardDTO } from '@/lib/types';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { JobCard } from '@/components/jobs/JobCard';
import { ResourceCard } from '@/components/resources/ResourceCard';
import { EmptyState } from '@/components/ui/primitives';

export default function SavedItemsPage() {
  const { user, loading, savedIds } = useAuth();
  const router = useRouter();
  const [jobs, setJobs] = useState<Array<{ bookmarkId: string; job: JobCardDTO }>>([]);
  const [resources, setResources] = useState<Array<{ bookmarkId: string; resource: ResourceCardDTO }>>([]);
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
      return;
    }
    if (user) {
      setFetching(true);
      void apiFetch<{
        jobs: Array<{ bookmarkId: string; job: JobCardDTO }>;
        resources: Array<{ bookmarkId: string; resource: ResourceCardDTO }>;
      }>('/me/bookmarks').then((res) => {
        if (res.ok && res.data) {
          setJobs(res.data.jobs);
          setResources(res.data.resources);
        }
        setFetching(false);
      });
    }
  }, [user, loading, router, savedIds.size]);

  if (loading || !user) {
    return <div className="container-portal py-12 text-sm text-muted">Loading saved items...</div>;
  }

  return (
    <section className="container-portal py-8 sm:py-10">
      <Breadcrumbs
        items={[
          { label: 'Home', href: '/' },
          { label: 'Account', href: '/account' },
          { label: 'Saved Items' },
        ]}
      />
      <h1 className="text-3xl font-extrabold text-navy">Saved Items</h1>
      <p className="mt-1 text-sm text-muted">
        Jobs and study resources you bookmarked. Status updates automatically reflect expired openings.
      </p>

      {fetching ? (
        <div className="mt-8 text-sm text-muted">Loading bookmarks...</div>
      ) : (
        <div className="mt-8 space-y-10">
          <div>
            <h2 className="mb-4 text-xl font-bold text-navy">Saved Jobs ({jobs.length})</h2>
            {jobs.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {jobs.map(({ bookmarkId, job }) => (
                  <JobCard key={bookmarkId} job={job} />
                ))}
              </div>
            ) : (
              <EmptyState
                title="No saved jobs yet"
                description="Tap the bookmark icon on any job card to keep track of it here."
                action={
                  <Link
                    href="/jobs"
                    className="inline-flex min-h-[42px] items-center rounded-[8px] bg-primary px-4 text-sm font-semibold text-white"
                  >
                    Browse Jobs
                  </Link>
                }
              />
            )}
          </div>

          <div>
            <h2 className="mb-4 text-xl font-bold text-navy">
              Saved Study Resources ({resources.length})
            </h2>
            {resources.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {resources.map(({ bookmarkId, resource }) => (
                  <ResourceCard key={bookmarkId} resource={resource} />
                ))}
              </div>
            ) : (
              <EmptyState
                title="No saved study resources yet"
                description="Bookmark cheat sheets, notes, or roadmaps to revisit while preparing."
                action={
                  <Link
                    href="/resources"
                    className="inline-flex min-h-[42px] items-center rounded-[8px] bg-accent px-4 text-sm font-semibold text-white"
                  >
                    Explore Resources
                  </Link>
                }
              />
            )}
          </div>
        </div>
      )}
    </section>
  );
}
