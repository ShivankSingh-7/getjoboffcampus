import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Code2,
  Database,
  GraduationCap,
  LineChart,
  MapPin,
  Search,
  Server,
  Sparkles,
} from 'lucide-react';
import { serverApiGet } from '@/lib/serverApi';
import type { JobCardDTO, ResourceCardDTO } from '@/lib/types';
import { JobCard } from '@/components/jobs/JobCard';
import { ResourceCard } from '@/components/resources/ResourceCard';
import { EmptyState } from '@/components/ui/primitives';

export const dynamic = 'force-dynamic';

const CATEGORY_TILES = [
  { label: 'Software Engineering', href: '/jobs?category=software', Icon: Code2 },
  { label: 'Data & AI', href: '/jobs?category=data', Icon: Database },
  { label: 'Analyst Roles', href: '/jobs?category=analyst', Icon: LineChart },
  { label: 'IT & Systems', href: '/jobs?category=it', Icon: Server },
  { label: 'Internships', href: '/jobs/internships', Icon: GraduationCap },
  { label: 'Freshers', href: '/jobs/freshers', Icon: Briefcase },
];

export default async function HomePage() {
  const [latestRes, featuredRes, resourcesRes] = await Promise.all([
    serverApiGet<JobCardDTO[]>('/jobs?limit=6&sort=newest', { revalidate: 30 }),
    serverApiGet<JobCardDTO[]>('/jobs?featured=true&limit=3', { revalidate: 60 }),
    serverApiGet<ResourceCardDTO[]>('/resources?limit=3', { revalidate: 60 }),
  ]);

  const latestJobs = latestRes.ok && Array.isArray(latestRes.data) ? latestRes.data : [];
  const featuredJobs = featuredRes.ok && Array.isArray(featuredRes.data) ? featuredRes.data : [];
  const resources = resourcesRes.ok && Array.isArray(resourcesRes.data) ? resourcesRes.data : [];

  return (
    <>
      {/* Compact, content-led hero & search */}
      <section className="border-b border-border bg-surface py-10 sm:py-14">
        <div className="container-portal">
          <div className="max-w-3xl">
            <h1 className="text-[30px] sm:text-[42px] font-extrabold leading-[1.15] text-navy">
              Verified off-campus jobs &amp; preparation, in one place.
            </h1>
            <p className="mt-3 text-base sm:text-lg text-muted leading-relaxed">
              Direct links to official employer portals — no login required to apply, no pop-up traps. Curated for Indian students, freshers, and early-career professionals.
            </p>
          </div>

          <form
            action="/jobs"
            method="GET"
            className="mt-6 grid grid-cols-1 gap-2.5 rounded-[12px] border border-border bg-canvas p-2.5 sm:grid-cols-[minmax(0,1fr)_220px_auto]"
          >
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                name="q"
                placeholder="Role, company, or skill (e.g. Microsoft, Java, SQL)"
                aria-label="Search role, company, or skill"
                className="min-h-[46px] w-full rounded-[8px] border border-border bg-surface pl-10 pr-3 text-sm text-navy placeholder:text-slate-400"
              />
            </div>
            <div className="relative">
              <MapPin
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                type="text"
                name="location"
                placeholder="City or Remote"
                aria-label="Filter by location"
                className="min-h-[46px] w-full rounded-[8px] border border-border bg-surface pl-10 pr-3 text-sm text-navy placeholder:text-slate-400"
              />
            </div>
            <button
              type="submit"
              className="min-h-[46px] rounded-[8px] bg-primary px-6 text-sm font-semibold text-white hover:bg-primary-hover transition-colors cursor-pointer"
            >
              Find Jobs
            </button>
          </form>

          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted">Quick links:</span>
            <Link
              href="/jobs/freshers"
              className="rounded-full border border-border bg-surface px-3.5 py-1 font-medium text-navy hover:border-primary hover:text-primary transition-colors"
            >
              Fresher Jobs
            </Link>
            <Link
              href="/jobs/internships"
              className="rounded-full border border-border bg-surface px-3.5 py-1 font-medium text-navy hover:border-primary hover:text-primary transition-colors"
            >
              Internships
            </Link>
            <Link
              href="/jobs/experienced"
              className="rounded-full border border-border bg-surface px-3.5 py-1 font-medium text-navy hover:border-primary hover:text-primary transition-colors"
            >
              Experienced Roles
            </Link>
            <Link
              href="/resources"
              className="rounded-full border border-teal-200 bg-accent-soft px-3.5 py-1 font-medium text-accent hover:bg-teal-100 transition-colors"
            >
              Study Resources
            </Link>
          </div>
        </div>
      </section>

      {/* Featured jobs — rendered ONLY when configured */}
      {featuredJobs.length > 0 && (
        <section className="container-portal pt-10">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-xl sm:text-2xl font-bold text-navy">
              <Sparkles className="h-5 w-5 text-primary" aria-hidden="true" />
              Featured Openings
            </h2>
            <Link
              href="/jobs"
              className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
            >
              View all <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {featuredJobs.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        </section>
      )}

      {/* Latest verified jobs near top */}
      <section className="container-portal py-10 sm:py-12">
        <div className="mb-5 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-2xl sm:text-[28px] font-bold text-navy">Latest Opportunities</h2>
            <p className="mt-0.5 text-sm text-muted">
              Newest verified active postings ordered by publication date.
            </p>
          </div>
          <Link
            href="/jobs"
            className="inline-flex shrink-0 items-center gap-1 rounded-[8px] border border-border bg-surface px-3.5 py-2 text-sm font-semibold text-navy hover:border-primary hover:text-primary"
          >
            All Jobs <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {latestJobs.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {latestJobs.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        ) : (
          <EmptyState
            title={latestRes.ok ? 'No active jobs published yet' : 'Job feed not connected yet'}
            description={
              latestRes.ok
                ? 'Fresh verified off-campus openings will appear here as soon as our editorial team publishes them.'
                : 'Configure MONGODB_URI and start the backend API to serve real published job listings.'
            }
            action={
              <Link
                href="/resources"
                className="inline-flex min-h-[42px] items-center rounded-[8px] bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-hover"
              >
                Explore Study Resources
              </Link>
            }
          />
        )}
      </section>

      {/* Explore by category */}
      <section className="border-y border-border bg-surface py-10 sm:py-12">
        <div className="container-portal">
          <h2 className="text-2xl sm:text-[28px] font-bold text-navy">Browse by Category</h2>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {CATEGORY_TILES.map(({ label, href, Icon }) => (
              <Link
                key={label}
                href={href}
                className="flex flex-col items-start gap-2.5 rounded-[12px] border border-border bg-canvas p-4 hover:border-primary hover:bg-primary-soft/50 transition-colors"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-primary-soft text-primary">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="text-sm font-semibold text-navy leading-snug">{label}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Study resources preview */}
      <section className="container-portal py-10 sm:py-14">
        <div className="mb-5 flex items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-2xl sm:text-[28px] font-bold text-navy">
              <BookOpen className="h-6 w-6 text-accent" aria-hidden="true" />
              Prepare for Your Next Interview
            </h2>
            <p className="mt-0.5 text-sm text-muted">
              Free cheat sheets, short notes, interview guides, and career roadmaps.
            </p>
          </div>
          <Link
            href="/resources"
            className="inline-flex shrink-0 items-center gap-1 rounded-[8px] border border-border bg-surface px-3.5 py-2 text-sm font-semibold text-accent hover:border-accent"
          >
            All Resources <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {resources.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {resources.map((res) => (
              <ResourceCard key={res.id} resource={res} />
            ))}
          </div>
        ) : (
          <EmptyState
            title="Study portal ready for content"
            description="Original cheat sheets, PDF notes, and preparation roadmaps will appear here once published."
            action={
              <Link
                href="/resources/cheat-sheets"
                className="inline-flex min-h-[42px] items-center rounded-[8px] bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-hover"
              >
                Browse Categories
              </Link>
            }
          />
        )}
      </section>
    </>
  );
}
