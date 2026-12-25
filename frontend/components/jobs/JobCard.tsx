import React from 'react';
import Link from 'next/link';
import {
  Briefcase,
  Calendar,
  Clock,
  GraduationCap,
  IndianRupee,
  MapPin,
} from 'lucide-react';
import type { JobCardDTO } from '@/lib/types';
import { CompanyAvatar, StatusPill } from '@/components/ui/primitives';
import { SaveButton } from '@/components/account/SaveButton';
import { getEmploymentTypeLabel, getWorkModeLabel } from '@/lib/constants';
import {
  formatCompensation,
  formatDeadlineLabel,
  formatExperience,
  formatRelativeDate,
} from '@/lib/format';

export function JobCard({ job }: { job: JobCardDTO }) {
  const locationText =
    job.locations?.length > 0
      ? job.locations.map((l) => l.label).slice(0, 2).join(', ')
      : job.workMode === 'remote'
        ? 'Remote'
        : 'Location not disclosed';

  const showStatusPill =
    job.lifecycleStatus === 'CLOSING_SOON' ||
    job.lifecycleStatus === 'EXPIRED' ||
    job.lifecycleStatus === 'ARCHIVED';

  const hasSalary = job.compensation?.disclosed;

  return (
    <article className="group flex flex-col rounded-[12px] border border-border bg-surface p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3.5">
          <CompanyAvatar name={job.company.name} logoUrl={job.company.logoUrl} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate text-sm font-medium text-muted">{job.company.name}</span>
              {showStatusPill && <StatusPill status={job.lifecycleStatus} />}
            </div>
            <h3 className="mt-0.5 text-[17px] sm:text-lg font-bold leading-snug text-navy group-hover:text-primary transition-colors">
              <Link href={`/jobs/${job.slug}`} className="hover:underline underline-offset-2">
                {job.title}
              </Link>
            </h3>
          </div>
        </div>
        <SaveButton targetType="job" targetId={job.id} />
      </div>

      {/* Key scannable facts */}
      <div className="mt-4 grid grid-cols-1 gap-x-4 gap-y-2 text-sm text-text sm:grid-cols-2">
        <div className="flex items-center gap-2 min-w-0">
          <MapPin className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
          <span className="truncate">
            {locationText}
            {job.workMode && job.workMode !== 'not-disclosed' && !locationText.toLowerCase().includes(job.workMode)
              ? ` · ${getWorkModeLabel(job.workMode)}`
              : ''}
          </span>
        </div>
        <div className="flex items-center gap-2 min-w-0">
          <Briefcase className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
          <span className="truncate">
            {getEmploymentTypeLabel(job.employmentType)} · {formatExperience(job.experience)}
          </span>
        </div>
        {job.batchYears?.length > 0 && (
          <div className="flex items-center gap-2 min-w-0">
            <GraduationCap className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
            <span className="truncate">Batch: {job.batchYears.join(', ')}</span>
          </div>
        )}
        {hasSalary && (
          <div className="flex items-center gap-2 min-w-0">
            <IndianRupee className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
            <span className="truncate font-medium text-navy">{formatCompensation(job.compensation)}</span>
          </div>
        )}
      </div>

      {/* Concise skill tags */}
      {job.skills?.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {job.skills.slice(0, 5).map((skill) => (
            <span
              key={skill}
              className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700"
            >
              {skill}
            </span>
          ))}
          {job.skills.length > 5 && (
            <span className="rounded-md bg-slate-50 px-2 py-0.5 text-xs text-muted">
              +{job.skills.length - 5}
            </span>
          )}
        </div>
      )}

      {/* Footer dates + action */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3.5 text-xs text-muted">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {job.publishedAt && (
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              Posted {formatRelativeDate(job.publishedAt)}
            </span>
          )}
          {job.deadlineMode === 'SPECIFIC_DATE' && job.deadlineAt && (
            <span
              className={`inline-flex items-center gap-1 ${
                job.lifecycleStatus === 'CLOSING_SOON' ? 'font-semibold text-warning' : ''
              }`}
            >
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              Last date: {formatDeadlineLabel(job.deadlineMode, job.deadlineAt, job.daysUntilDeadline)}
            </span>
          )}
        </div>
        <Link
          href={`/jobs/${job.slug}`}
          className="inline-flex min-h-[36px] items-center rounded-[8px] bg-primary-soft px-3.5 text-sm font-semibold text-primary hover:bg-primary hover:text-white transition-colors"
        >
          View Job
        </Link>
      </div>
    </article>
  );
}
