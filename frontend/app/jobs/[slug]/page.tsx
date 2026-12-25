import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import {
  AlertTriangle,
  Archive,
  BookOpen,
  Briefcase,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Flag,
  GraduationCap,
  IndianRupee,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { serverApiGet } from '@/lib/serverApi';
import type { JobCardDTO, JobDetailDTO, ResourceCardDTO } from '@/lib/types';
import { DEFAULT_SITE_URL, getEmploymentTypeLabel, getJobCategoryLabel, getWorkModeLabel } from '@/lib/constants';
import {
  formatCompensation,
  formatDateIST,
  formatDeadlineLabel,
  formatExperience,
  optimizeCloudinaryImageUrl,
} from '@/lib/format';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { CompanyAvatar, StatusPill } from '@/components/ui/primitives';
import { JobApplySection } from '@/components/jobs/JobApplySection';
import { JobCard } from '@/components/jobs/JobCard';
import { ResourceCard } from '@/components/resources/ResourceCard';
import { JsonLd } from '@/components/seo/JsonLd';

export const dynamic = 'force-dynamic';

interface JobDetailPayload {
  job: JobDetailDTO;
  redirectToSlug: string | null;
  resources: ResourceCardDTO[];
  similarJobs: JobCardDTO[];
}

function buildJobPostingSchema(job: JobDetailDTO): Record<string, unknown> {
  const employmentTypeMap: Record<string, string> = {
    'full-time': 'FULL_TIME',
    internship: 'INTERN',
    contract: 'CONTRACTOR',
    'part-time': 'PART_TIME',
    other: 'OTHER',
  };

  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: job.title,
    description: job.plainDescription || `${job.title} opening at ${job.company.name}.`,
    datePosted: job.publishedAt || job.updatedAt,
    employmentType: employmentTypeMap[job.employmentType] || 'FULL_TIME',
    hiringOrganization: {
      '@type': 'Organization',
      name: job.company.name,
      ...(job.company.logoUrl ? { logo: job.company.logoUrl } : {}),
    },
    url: `${DEFAULT_SITE_URL}/jobs/${job.slug}`,
  };

  if (job.deadlineMode === 'SPECIFIC_DATE' && job.deadlineAt) {
    schema.validThrough = job.deadlineAt;
  }

  if (job.workMode === 'remote') {
    schema.jobLocationType = 'TELECOMMUTE';
    schema.applicantLocationRequirements = { '@type': 'Country', name: 'India' };
  } else if (job.locations?.length) {
    schema.jobLocation = job.locations.map((loc) => ({
      '@type': 'Place',
      address: {
        '@type': 'PostalAddress',
        ...(loc.city ? { addressLocality: loc.city } : {}),
        ...(loc.state ? { addressRegion: loc.state } : {}),
        addressCountry: loc.country || 'IN',
      },
    }));
  }

  if (job.compensation?.disclosed && (job.compensation.min != null || job.compensation.max != null)) {
    schema.baseSalary = {
      '@type': 'MonetaryAmount',
      currency: job.compensation.currency || 'INR',
      value: {
        '@type': 'QuantitativeValue',
        ...(job.compensation.min != null ? { minValue: job.compensation.min } : {}),
        ...(job.compensation.max != null ? { maxValue: job.compensation.max } : {}),
        unitText: job.compensation.frequency === 'MONTHLY' ? 'MONTH' : 'YEAR',
      },
    };
  }

  return schema;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const res = await serverApiGet<JobDetailPayload>(`/jobs/${encodeURIComponent(slug)}`, {
    revalidate: false,
  });
  if (!res.ok || !res.data?.job) {
    return { title: 'Job Not Found', robots: { index: false, follow: false } };
  }
  const job = res.data.job;
  const title = job.seo?.title || `${job.title} at ${job.company.name}`;
  const description =
    job.seo?.description ||
    job.plainDescription ||
    `Verified off-campus ${getEmploymentTypeLabel(job.employmentType).toLowerCase()} opportunity: ${job.title} at ${job.company.name}.`;
  const canonicalUrl = `${DEFAULT_SITE_URL}/jobs/${job.slug}`;
  const isExpiredOrArchived = !job.lifecycle.isJobPostingSchemaEligible;

  return {
    title,
    description: description.slice(0, 160),
    alternates: { canonical: canonicalUrl },
    // Do not index expired/archived job pages as active strategy
    robots: isExpiredOrArchived ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: {
      title,
      description: description.slice(0, 160),
      url: canonicalUrl,
      type: 'article',
      images: job.featuredImage?.url
        ? [{ url: job.featuredImage.url, alt: job.featuredImage.altText }]
        : [{ url: '/og-default.svg', width: 1200, height: 630, alt: title }],
    },
  };
}

export default async function JobDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const res = await serverApiGet<JobDetailPayload>(`/jobs/${encodeURIComponent(slug)}`, {
    revalidate: false,
  });

  if (res.status === 404 || !res.ok || !res.data?.job) {
    notFound();
  }

  if (res.data.redirectToSlug && res.data.redirectToSlug !== slug) {
    permanentRedirect(`/jobs/${res.data.redirectToSlug}`);
  }

  const { job, resources, similarJobs } = res.data;
  const locationText =
    job.locations?.length > 0
      ? job.locations.map((l) => l.label).join(' · ')
      : job.workMode === 'remote'
        ? 'Remote'
        : 'Not disclosed';

  const sectionBlocks: Array<{ id: string; title: string; html: string }> = [
    { id: 'overview', title: 'Job Overview', html: job.sections.overview },
    { id: 'responsibilities', title: 'Key Responsibilities', html: job.sections.responsibilities },
    { id: 'requirements', title: 'Required Qualifications', html: job.sections.requiredQualifications },
    { id: 'preferred', title: 'Preferred Qualifications', html: job.sections.preferredQualifications },
    { id: 'selection', title: 'Selection Process', html: job.sections.selectionProcess },
    { id: 'additional', title: 'Additional Details', html: job.sections.additionalDetails },
    { id: 'about-company', title: `About ${job.company.name}`, html: job.sections.aboutCompany },
  ].filter((s) => Boolean(s.html && s.html.trim()));

  return (
    <article className="container-portal py-8 sm:py-10 pb-24 sm:pb-12">
      {/* Emit JobPosting JSON-LD strictly on active/eligible individual job pages */}
      {job.lifecycle.isJobPostingSchemaEligible && <JsonLd data={buildJobPostingSchema(job)} />}

      <Breadcrumbs
        items={[
          { label: 'Home', href: '/' },
          { label: 'Jobs', href: '/jobs' },
          { label: job.title },
        ]}
      />

      {/* Expired / Archived Notice */}
      {job.lifecycle.status === 'EXPIRED' && (
        <div className="mb-6 flex items-start gap-3 rounded-[12px] border border-red-200 bg-red-50 p-4 text-sm text-danger">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-bold">This opening has expired</p>
            <p className="mt-0.5 text-red-800">
              Applications are closed. Browse similar active openings below or visit{' '}
              <Link href="/jobs" className="underline font-semibold">
                all active jobs
              </Link>
              .
            </p>
          </div>
        </div>
      )}

      {job.lifecycle.status === 'ARCHIVED' && (
        <div className="mb-6 flex items-start gap-3 rounded-[12px] border border-slate-300 bg-slate-100 p-4 text-sm text-slate-700">
          <Archive className="mt-0.5 h-5 w-5 shrink-0 text-archived" />
          <div>
            <p className="font-bold text-navy">Archived job listing</p>
            <p className="mt-0.5">
              This posting is kept for reference only and is no longer accepting applications. Explore current alternatives below.
            </p>
          </div>
        </div>
      )}

      {/* Main header card */}
      <div className="rounded-[12px] border border-border bg-surface p-5 sm:p-8 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4 min-w-0">
            <CompanyAvatar name={job.company.name} logoUrl={job.company.logoUrl} size="lg" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-muted">{job.company.name}</span>
                <StatusPill status={job.lifecycle.status} />
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                  {getJobCategoryLabel(job.category)}
                </span>
              </div>
              <h1 className="mt-1.5 text-[26px] sm:text-[36px] font-extrabold leading-tight text-navy">
                {job.title}
              </h1>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-muted">
                {job.publishedAt && <span>Posted {formatDateIST(job.publishedAt)}</span>}
                <span>Updated {formatDateIST(job.updatedAt)}</span>
                {job.verifiedAt && (
                  <span className="inline-flex items-center gap-1 text-success font-medium">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    Source checked {formatDateIST(job.verifiedAt)}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Key facts grid */}
        <div className="mt-6 grid grid-cols-1 gap-3 rounded-[10px] border border-border bg-canvas p-4 sm:grid-cols-2 lg:grid-cols-3 text-sm">
          <div className="flex items-start gap-2.5">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <div className="text-xs font-medium text-muted">Location &amp; Mode</div>
              <div className="font-semibold text-navy">
                {locationText}
                {job.workMode !== 'not-disclosed' ? ` (${getWorkModeLabel(job.workMode)})` : ''}
              </div>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Briefcase className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <div className="text-xs font-medium text-muted">Type &amp; Experience</div>
              <div className="font-semibold text-navy">
                {getEmploymentTypeLabel(job.employmentType)} · {formatExperience(job.experience)}
              </div>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <IndianRupee className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <div className="text-xs font-medium text-muted">Salary / Stipend</div>
              <div className="font-semibold text-navy">{formatCompensation(job.compensation)}</div>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <div className="text-xs font-medium text-muted">Last Date to Apply</div>
              <div
                className={`font-semibold ${
                  job.lifecycle.status === 'CLOSING_SOON' ? 'text-warning' : 'text-navy'
                }`}
              >
                {formatDeadlineLabel(
                  job.deadlineMode,
                  job.deadlineAt,
                  job.lifecycle.daysUntilDeadline
                )}
              </div>
            </div>
          </div>
          {job.batchYears?.length > 0 && (
            <div className="flex items-start gap-2.5">
              <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <div className="text-xs font-medium text-muted">Eligible Batches</div>
                <div className="font-semibold text-navy">{job.batchYears.join(', ')}</div>
              </div>
            </div>
          )}
          {job.sourceUrl && (
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
              <div className="min-w-0">
                <div className="text-xs font-medium text-muted">Official Source</div>
                <a
                  href={job.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="inline-flex items-center gap-1 font-semibold text-primary hover:underline truncate max-w-full"
                >
                  View source <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                </a>
              </div>
            </div>
          )}
        </div>

        <div className="mt-6">
          <JobApplySection job={job} resources={resources} />
        </div>
      </div>

      {/* Main readable body */}
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          {/* Optional featured image */}
          {job.featuredImage?.url && (
            <figure className="overflow-hidden rounded-[12px] border border-border bg-surface">
              <img
                src={optimizeCloudinaryImageUrl(job.featuredImage.url, 1200)}
                alt={job.featuredImage.altText}
                decoding="async"
                className="w-full h-auto max-h-[420px] object-cover aspect-[16/9]"
              />
              {job.featuredImage.caption && (
                <figcaption className="px-4 py-2 text-xs text-muted border-t border-border">
                  {job.featuredImage.caption}
                </figcaption>
              )}
            </figure>
          )}

          {/* Eligibility pills */}
          {(job.qualifications?.length > 0 ||
            job.branches?.length > 0 ||
            job.skills?.length > 0 ||
            job.otherCriteria) && (
            <section className="rounded-[12px] border border-border bg-surface p-5 sm:p-6 space-y-4">
              <h2 className="text-xl font-bold text-navy">Eligibility &amp; Skills</h2>
              {job.qualifications?.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-muted">Qualifications</h3>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {job.qualifications.map((q) => (
                      <span
                        key={q}
                        className="rounded-md bg-slate-100 px-2.5 py-1 text-sm font-medium text-navy"
                      >
                        {q}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {job.branches?.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-muted">Eligible Branches</h3>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {job.branches.map((b) => (
                      <span
                        key={b}
                        className="rounded-md bg-slate-100 px-2.5 py-1 text-sm font-medium text-navy"
                      >
                        {b}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {job.skills?.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-muted">Required Skills</h3>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {job.skills.map((s) => (
                      <Link
                        key={s}
                        href={`/resources?skill=${encodeURIComponent(s)}`}
                        className="rounded-full border border-blue-200 bg-primary-soft px-3 py-1 text-sm font-medium text-primary hover:bg-blue-100 transition-colors"
                      >
                        {s}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
              {job.otherCriteria && (
                <div className="rounded-[8px] bg-canvas p-3 text-sm text-text border border-border">
                  <strong className="text-navy">Additional criteria:</strong> {job.otherCriteria}
                </div>
              )}
            </section>
          )}

          {/* Description sections */}
          <div className="rounded-[12px] border border-border bg-surface p-5 sm:p-8 space-y-7">
            {sectionBlocks.length > 0 ? (
              sectionBlocks.map((sec) => (
                <section key={sec.id} id={sec.id}>
                  <h2 className="text-xl font-bold text-navy mb-2.5">{sec.title}</h2>
                  <div
                    className="article-prose"
                    dangerouslySetInnerHTML={{ __html: sec.html }}
                  />
                </section>
              ))
            ) : (
              <p className="text-sm text-muted">
                Refer to the official recruitment portal for full role responsibilities and eligibility details.
              </p>
            )}

            {/* Additional gallery images */}
            {job.galleryImages?.length > 0 && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-2">
                {job.galleryImages.map((img, i) => (
                  <figure
                    key={`${img.url}-${i}`}
                    className="overflow-hidden rounded-[10px] border border-border bg-canvas"
                  >
                    <img
                      src={optimizeCloudinaryImageUrl(img.url, 800)}
                      alt={img.altText}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-auto object-cover aspect-[4/3]"
                    />
                    {img.caption && (
                      <figcaption className="px-3 py-2 text-xs text-muted border-t border-border">
                        {img.caption}
                      </figcaption>
                    )}
                  </figure>
                ))}
              </div>
            )}
          </div>

          {/* Prepare for This Role — placed before bottom Apply action */}
          {resources.length > 0 && (
            <section className="rounded-[12px] border border-teal-200 bg-accent-soft/60 p-5 sm:p-6">
              <div className="mb-4 flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-accent" aria-hidden="true" />
                <h2 className="text-xl font-bold text-navy">Prepare for This Role</h2>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {resources.map((r) => (
                  <ResourceCard key={r.id} resource={r} showMatchedSkills />
                ))}
              </div>
            </section>
          )}

          {/* Bottom apply + report */}
          <div className="flex flex-col gap-4 rounded-[12px] border border-border bg-surface p-5 sm:p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-bold text-navy">Ready to apply?</h2>
              <p className="text-sm text-muted">
                You will be redirected directly to {job.company.name}&apos;s official application portal.
              </p>
            </div>
            <JobApplySection job={job} resources={resources} />
          </div>

          {/* Disclaimer + report link */}
          <div className="flex flex-col gap-2 rounded-[10px] border border-border bg-canvas p-4 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
            <p>
              Get Jobs Offcampus is an independent platform and is not affiliated with {job.company.name}. Always verify job details on the official careers portal before applying. Never pay fees for job applications.
            </p>
            <Link
              href={`/report-job?job=${encodeURIComponent(job.slug)}`}
              className="inline-flex shrink-0 items-center gap-1.5 font-semibold text-danger hover:underline"
            >
              <Flag className="h-3.5 w-3.5" aria-hidden="true" />
              Report this job
            </Link>
          </div>
        </div>

        {/* Desktop sidebar */}
        <aside className="space-y-5">
          <div className="rounded-[12px] border border-border bg-surface p-5">
            <h2 className="text-base font-bold text-navy">Quick Summary</h2>
            <dl className="mt-3 space-y-2.5 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Company</dt>
                <dd className="font-semibold text-navy text-right">{job.company.name}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Category</dt>
                <dd className="font-medium text-navy">{getJobCategoryLabel(job.category)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Employment</dt>
                <dd className="font-medium text-navy">{getEmploymentTypeLabel(job.employmentType)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Work Mode</dt>
                <dd className="font-medium text-navy">{getWorkModeLabel(job.workMode)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Experience</dt>
                <dd className="font-medium text-navy text-right">{formatExperience(job.experience)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Compensation</dt>
                <dd className="font-medium text-navy text-right">{formatCompensation(job.compensation)}</dd>
              </div>
              {job.externalRef && (
                <div className="flex justify-between gap-2">
                  <dt className="text-muted">Ref ID</dt>
                  <dd className="font-mono text-xs text-navy">{job.externalRef}</dd>
                </div>
              )}
            </dl>
          </div>
        </aside>
      </div>

      {/* Similar active jobs */}
      {similarJobs.length > 0 && (
        <section className="mt-12 border-t border-border pt-10">
          <h2 className="mb-5 text-2xl font-bold text-navy">Similar Active Opportunities</h2>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {similarJobs.map((sj) => (
              <JobCard key={sj.id} job={sj} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
