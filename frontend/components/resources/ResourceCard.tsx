import React from 'react';
import Link from 'next/link';
import { BookOpen, ExternalLink, FileDown, FileText } from 'lucide-react';
import type { ResourceCardDTO } from '@/lib/types';
import { getResourceCategoryLabel } from '@/lib/constants';
import { formatBytes } from '@/lib/format';
import { SaveButton } from '@/components/account/SaveButton';

export function ResourceCard({
  resource,
  showMatchedSkills = false,
}: {
  resource: ResourceCardDTO;
  showMatchedSkills?: boolean;
}) {
  const FormatIcon =
    resource.format === 'PDF'
      ? FileDown
      : resource.format === 'LINK'
        ? ExternalLink
        : FileText;

  return (
    <article className="group flex flex-col rounded-[12px] border border-border bg-surface p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 font-semibold text-accent">
            <BookOpen className="h-3 w-3" aria-hidden="true" />
            {getResourceCategoryLabel(resource.category)}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 font-medium text-muted">
            <FormatIcon className="h-3 w-3" aria-hidden="true" />
            {resource.format === 'COMBINED' ? 'Article + PDF' : resource.format}
          </span>
        </div>
        <SaveButton targetType="resource" targetId={resource.id} />
      </div>

      <h3 className="mt-3 text-lg font-bold leading-snug text-navy group-hover:text-accent transition-colors">
        <Link href={`/resources/${resource.slug}`} className="hover:underline underline-offset-2">
          {resource.title}
        </Link>
      </h3>

      <p className="mt-2 line-clamp-2 flex-1 text-sm text-muted leading-relaxed">
        {resource.excerpt}
      </p>

      {showMatchedSkills && resource.matchedSkills && resource.matchedSkills.length > 0 && (
        <p className="mt-2.5 text-xs font-medium text-accent">
          Matches: {resource.matchedSkills.join(', ')}
        </p>
      )}

      {resource.tags?.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {resource.tags.slice(0, 4).map((tag) => (
            <span
              key={tag}
              className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
            >
              {tag}
            </span>
          ))}
        </div>
      )}

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted">
        <span className="capitalize">
          {resource.level}
          {resource.hasPdf && resource.pdfBytes ? ` · PDF ${formatBytes(resource.pdfBytes)}` : ''}
        </span>
        <Link
          href={`/resources/${resource.slug}`}
          className="inline-flex min-h-[36px] items-center rounded-[8px] bg-accent-soft px-3.5 text-sm font-semibold text-accent hover:bg-accent hover:text-white transition-colors"
        >
          {resource.hasPdf ? 'Read / PDF' : 'Read Guide'}
        </Link>
      </div>
    </article>
  );
}
