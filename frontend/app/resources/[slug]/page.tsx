import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BookOpen, Calendar, ExternalLink, User } from 'lucide-react';
import { serverApiGet } from '@/lib/serverApi';
import type { JobCardDTO, ResourceCardDTO, ResourceDetailDTO } from '@/lib/types';
import { DEFAULT_SITE_URL, getResourceCategoryLabel } from '@/lib/constants';
import { formatDateIST } from '@/lib/format';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { SaveButton } from '@/components/account/SaveButton';
import { LazyPdfPreview } from '@/components/resources/LazyPdfPreview';
import { ResourceCard } from '@/components/resources/ResourceCard';
import { JobCard } from '@/components/jobs/JobCard';
import { JsonLd } from '@/components/seo/JsonLd';

export const dynamic = 'force-dynamic';

interface ResourceDetailPayload {
  resource: ResourceDetailDTO;
  relatedResources: ResourceCardDTO[];
  matchingJobs: JobCardDTO[];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const res = await serverApiGet<ResourceDetailPayload>(`/resources/${encodeURIComponent(slug)}`, {
    revalidate: false,
  });
  if (!res.ok || !res.data?.resource) {
    return { title: 'Resource Not Found', robots: { index: false, follow: false } };
  }
  const r = res.data.resource;
  const title = r.seo?.title || r.title;
  const description = (r.seo?.description || r.excerpt).slice(0, 160);
  const canonical = `${DEFAULT_SITE_URL}/resources/${r.slug}`;
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      title,
      description,
      url: canonical,
      type: 'article',
      images: r.thumbnailUrl ? [{ url: r.thumbnailUrl }] : [{ url: '/og-default.svg', width: 1200, height: 630 }],
    },
  };
}

export default async function ResourceDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const res = await serverApiGet<ResourceDetailPayload>(`/resources/${encodeURIComponent(slug)}`, {
    revalidate: false,
  });
  if (res.status === 404 || !res.ok || !res.data?.resource) {
    notFound();
  }

  const { resource, relatedResources, matchingJobs } = res.data;

  const articleSchema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: resource.title,
    description: resource.excerpt,
    author: { '@type': 'Organization', name: resource.authorName || 'Get Jobs Offcampus' },
    publisher: { '@type': 'Organization', name: 'Get Jobs Offcampus' },
    datePublished: resource.publishedAt || resource.updatedAt,
    dateModified: resource.updatedAt,
    mainEntityOfPage: `${DEFAULT_SITE_URL}/resources/${resource.slug}`,
  };

  return (
    <article className="container-portal py-8 sm:py-10">
      <JsonLd data={articleSchema} />

      <Breadcrumbs
        items={[
          { label: 'Home', href: '/' },
          { label: 'Study Resources', href: '/resources' },
          {
            label: getResourceCategoryLabel(resource.category),
            href: `/resources/${resource.category}`,
          },
          { label: resource.title },
        ]}
      />

      <div className="mx-auto max-w-[820px]">
        <header className="mb-6">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-3 py-1 font-semibold text-accent">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              {getResourceCategoryLabel(resource.category)}
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium capitalize text-muted">
              {resource.level}
            </span>
          </div>

          <h1 className="mt-3 text-[28px] sm:text-[40px] font-extrabold leading-tight text-navy">
            {resource.title}
          </h1>
          <p className="mt-3 text-base sm:text-lg text-muted leading-relaxed">{resource.excerpt}</p>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-y border-border py-3 text-sm text-muted">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1.5">
                <User className="h-4 w-4" aria-hidden="true" />
                {resource.authorName}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4" aria-hidden="true" />
                Updated {formatDateIST(resource.updatedAt)}
              </span>
            </div>
            <SaveButton targetType="resource" targetId={resource.id} variant="button" />
          </div>
        </header>

        {/* PDF Preview & Guest Download */}
        {resource.hasPdf && (
          <div className="mb-8">
            <LazyPdfPreview
              slug={resource.slug}
              fileName={resource.pdfFileName}
              bytes={resource.pdfBytes}
            />
          </div>
        )}

        {/* Indexable HTML article body */}
        {resource.bodyHtml && (
          <div className="rounded-[12px] border border-border bg-surface p-5 sm:p-8">
            <div
              className="article-prose mx-auto"
              dangerouslySetInnerHTML={{ __html: resource.bodyHtml }}
            />
          </div>
        )}

        {/* Curated external links */}
        {resource.externalLinks?.length > 0 && (
          <section className="mt-8 rounded-[12px] border border-border bg-surface p-5 sm:p-6">
            <h2 className="text-lg font-bold text-navy">Curated External References</h2>
            <p className="mt-1 text-xs text-muted">
              Official documentation and external learning sites (open in a new tab).
            </p>
            <ul className="mt-4 space-y-2.5">
              {resource.externalLinks.map((lnk, idx) => (
                <li key={`${lnk.url}-${idx}`}>
                  <a
                    href={lnk.url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="flex items-start justify-between gap-3 rounded-[8px] border border-border bg-canvas p-3.5 hover:border-accent transition-colors"
                  >
                    <div>
                      <div className="text-sm font-semibold text-navy">{lnk.label}</div>
                      {lnk.description && <div className="mt-0.5 text-xs text-muted">{lnk.description}</div>}
                    </div>
                    <ExternalLink className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Tags & Attribution */}
        <div className="mt-6 flex flex-wrap gap-1.5">
          {resource.tags.map((tag) => (
            <Link
              key={tag}
              href={`/resources?skill=${encodeURIComponent(tag)}`}
              className="rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-navy hover:border-accent hover:text-accent"
            >
              #{tag}
            </Link>
          ))}
        </div>

        {(resource.sourceNote || resource.licenseNote) && (
          <div className="mt-6 rounded-[10px] border border-border bg-canvas p-4 text-xs text-muted space-y-1">
            {resource.sourceNote && (
              <p>
                <strong className="text-navy">Source:</strong> {resource.sourceNote}
              </p>
            )}
            {resource.licenseNote && (
              <p>
                <strong className="text-navy">Rights / License:</strong> {resource.licenseNote}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Matching active jobs */}
      {matchingJobs.length > 0 && (
        <section className="mt-12 border-t border-border pt-10">
          <h2 className="mb-5 text-2xl font-bold text-navy">Related Active Jobs</h2>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {matchingJobs.map((j) => (
              <JobCard key={j.id} job={j} />
            ))}
          </div>
        </section>
      )}

      {/* Related study resources */}
      {relatedResources.length > 0 && (
        <section className="mt-12 border-t border-border pt-10">
          <h2 className="mb-5 text-2xl font-bold text-navy">More Study Resources</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {relatedResources.map((r) => (
              <ResourceCard key={r.id} resource={r} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
