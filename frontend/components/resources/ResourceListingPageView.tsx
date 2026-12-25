import React from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { serverApiGet } from '@/lib/serverApi';
import type { PaginationMeta, ResourceCardDTO, ResourceCategory } from '@/lib/types';
import { RESOURCE_CATEGORIES } from '@/lib/constants';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { ResourceCard } from './ResourceCard';
import { EmptyState, Pagination } from '@/components/ui/primitives';

export async function ResourceListingPageView({
  title,
  description,
  basePath,
  category,
  searchParams,
}: {
  title: string;
  description: string;
  basePath: string;
  category?: ResourceCategory;
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const read = (k: string) => (typeof searchParams[k] === 'string' ? (searchParams[k] as string).trim() : '');
  const q = read('q');
  const level = read('level');
  const format = read('format');
  const skill = read('skill');
  const page = read('page') || '1';

  const query = new URLSearchParams();
  if (q) query.set('q', q);
  if (category) query.set('category', category);
  if (level) query.set('level', level);
  if (format) query.set('format', format);
  if (skill) query.set('skill', skill);
  query.set('page', page);
  query.set('limit', '12');

  const res = await serverApiGet<ResourceCardDTO[]>(`/resources?${query.toString()}`, { revalidate: 60 });
  const items = res.ok && Array.isArray(res.data) ? res.data : [];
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
      <Breadcrumbs
        items={[
          { label: 'Home', href: '/' },
          ...(category
            ? [{ label: 'Study Resources', href: '/resources' }, { label: title }]
            : [{ label: 'Study Resources' }]),
        ]}
      />

      <div className="mb-6">
        <h1 className="text-[28px] sm:text-4xl font-extrabold text-navy">{title}</h1>
        <p className="mt-1.5 max-w-2xl text-base text-muted">{description}</p>
      </div>

      {/* Category tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        <Link
          href="/resources"
          className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
            !category
              ? 'border-accent bg-accent text-white'
              : 'border-border bg-surface text-navy hover:border-accent hover:text-accent'
          }`}
        >
          All Resources
        </Link>
        {RESOURCE_CATEGORIES.map((cat) => (
          <Link
            key={cat.slug}
            href={`/resources/${cat.slug}`}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
              category === cat.slug
                ? 'border-accent bg-accent text-white'
                : 'border-border bg-surface text-navy hover:border-accent hover:text-accent'
            }`}
          >
            {cat.label}
          </Link>
        ))}
      </div>

      {/* Compact search & filters */}
      <form
        method="GET"
        action={basePath}
        className="mb-6 grid grid-cols-1 gap-3 rounded-[12px] border border-border bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_160px_160px_auto]"
      >
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Search topic, skill, or resource title..."
            className="min-h-[42px] w-full rounded-[8px] border border-border bg-canvas pl-9 pr-3 text-sm text-navy"
          />
        </div>
        <select
          name="level"
          defaultValue={level}
          aria-label="Difficulty level"
          className="min-h-[42px] rounded-[8px] border border-border bg-canvas px-3 text-sm text-navy"
        >
          <option value="">All Levels</option>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </select>
        <select
          name="format"
          defaultValue={format}
          aria-label="Content format"
          className="min-h-[42px] rounded-[8px] border border-border bg-canvas px-3 text-sm text-navy"
        >
          <option value="">All Formats</option>
          <option value="ARTICLE">Article</option>
          <option value="PDF">PDF</option>
          <option value="COMBINED">Article + PDF</option>
          <option value="LINK">Curated Link</option>
        </select>
        <button
          type="submit"
          className="min-h-[42px] rounded-[8px] bg-accent px-5 text-sm font-semibold text-white hover:bg-accent-hover cursor-pointer"
        >
          Filter
        </button>
      </form>

      {items.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((resItem) => (
            <ResourceCard key={resItem.id} resource={resItem} />
          ))}
        </div>
      ) : (
        <EmptyState
          title="No study resources found"
          description="Try another keyword or clear your filters. Our editorial team regularly publishes new guides and cheat sheets."
          action={
            <Link
              href="/resources"
              className="inline-flex min-h-[42px] items-center rounded-[8px] bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-hover"
            >
              View All Resources
            </Link>
          }
        />
      )}

      <Pagination
        pagination={pagination}
        basePath={basePath}
        searchParams={{ q, level, format, skill }}
      />
    </section>
  );
}
