'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Filter, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import {
  COMMON_BATCHES,
  EMPLOYMENT_TYPES,
  JOB_CATEGORIES,
  WORK_MODES,
} from '@/lib/constants';

export interface JobFilterValues {
  q?: string;
  location?: string;
  category?: string;
  type?: string;
  segment?: string;
  workMode?: string;
  batch?: string;
  skill?: string;
  minExp?: string;
  maxExp?: string;
  qualification?: string;
  branch?: string;
  closingSoon?: string;
  status?: string;
  sort?: string;
}

export function JobFilters({
  basePath,
  initial,
  hideSegment = false,
  hideType = false,
}: {
  basePath: string;
  initial: JobFilterValues;
  hideSegment?: boolean;
  hideType?: boolean;
}) {
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [values, setValues] = useState<JobFilterValues>(initial);

  const setField = (key: keyof JobFilterValues, val: string) => {
    setValues((prev) => ({ ...prev, [key]: val }));
  };

  const applyFilters = (nextValues: JobFilterValues = values) => {
    const params = new URLSearchParams();
    Object.entries(nextValues).forEach(([k, v]) => {
      if (v && v.trim()) params.set(k, v.trim());
    });
    const qs = params.toString();
    router.push(qs ? `${basePath}?${qs}` : basePath);
    setDrawerOpen(false);
  };

  const resetFilters = () => {
    const cleared: JobFilterValues = {};
    setValues(cleared);
    router.push(basePath);
    setDrawerOpen(false);
  };

  const activeCount = Object.entries(initial).filter(
    ([k, v]) => v && v.trim() && !['sort'].includes(k)
  ).length;

  const filterFormBody = (
    <div className="space-y-4">
      <div>
        <label htmlFor="flt-q" className="mb-1 block text-xs font-semibold text-navy">
          Role, Company, or Skill
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            id="flt-q"
            type="search"
            value={values.q || ''}
            onChange={(e) => setField('q', e.target.value)}
            placeholder="e.g. Microsoft, Java, Analyst"
            className="min-h-[42px] w-full rounded-[8px] border border-border bg-surface pl-9 pr-3 text-sm text-navy"
          />
        </div>
      </div>

      <div>
        <label htmlFor="flt-loc" className="mb-1 block text-xs font-semibold text-navy">
          Location
        </label>
        <input
          id="flt-loc"
          type="text"
          value={values.location || ''}
          onChange={(e) => setField('location', e.target.value)}
          placeholder="e.g. Bengaluru, Pune, Remote"
          className="min-h-[42px] w-full rounded-[8px] border border-border bg-surface px-3 text-sm text-navy"
        />
      </div>

      <div>
        <label htmlFor="flt-cat" className="mb-1 block text-xs font-semibold text-navy">
          Category
        </label>
        <select
          id="flt-cat"
          value={values.category || ''}
          onChange={(e) => setField('category', e.target.value)}
          className="min-h-[42px] w-full rounded-[8px] border border-border bg-surface px-3 text-sm text-navy"
        >
          <option value="">All Categories</option>
          {JOB_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      {!hideType && (
        <div>
          <label htmlFor="flt-type" className="mb-1 block text-xs font-semibold text-navy">
            Employment Type
          </label>
          <select
            id="flt-type"
            value={values.type || ''}
            onChange={(e) => setField('type', e.target.value)}
            className="min-h-[42px] w-full rounded-[8px] border border-border bg-surface px-3 text-sm text-navy"
          >
            <option value="">All Types</option>
            {EMPLOYMENT_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {!hideSegment && (
        <div>
          <label htmlFor="flt-seg" className="mb-1 block text-xs font-semibold text-navy">
            Candidate Level
          </label>
          <select
            id="flt-seg"
            value={values.segment || ''}
            onChange={(e) => setField('segment', e.target.value)}
            className="min-h-[42px] w-full rounded-[8px] border border-border bg-surface px-3 text-sm text-navy"
          >
            <option value="">Freshers & Experienced</option>
            <option value="fresher">Freshers</option>
            <option value="experienced">Experienced</option>
          </select>
        </div>
      )}

      <div>
        <label htmlFor="flt-mode" className="mb-1 block text-xs font-semibold text-navy">
          Work Mode
        </label>
        <select
          id="flt-mode"
          value={values.workMode || ''}
          onChange={(e) => setField('workMode', e.target.value)}
          className="min-h-[42px] w-full rounded-[8px] border border-border bg-surface px-3 text-sm text-navy"
        >
          <option value="">Any Work Mode</option>
          {WORK_MODES.filter((w) => w.value !== 'not-disclosed').map((w) => (
            <option key={w.value} value={w.value}>
              {w.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="flt-batch" className="mb-1 block text-xs font-semibold text-navy">
          Eligible Batch
        </label>
        <select
          id="flt-batch"
          value={values.batch || ''}
          onChange={(e) => setField('batch', e.target.value)}
          className="min-h-[42px] w-full rounded-[8px] border border-border bg-surface px-3 text-sm text-navy"
        >
          <option value="">Any Batch</option>
          {COMMON_BATCHES.map((b) => (
            <option key={b} value={String(b)}>
              {b}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor="flt-minexp" className="mb-1 block text-xs font-semibold text-navy">
            Min Exp (yrs)
          </label>
          <input
            id="flt-minexp"
            type="number"
            min={0}
            max={30}
            value={values.minExp || ''}
            onChange={(e) => setField('minExp', e.target.value)}
            placeholder="0"
            className="min-h-[42px] w-full rounded-[8px] border border-border bg-surface px-3 text-sm text-navy"
          />
        </div>
        <div>
          <label htmlFor="flt-maxexp" className="mb-1 block text-xs font-semibold text-navy">
            Max Exp (yrs)
          </label>
          <input
            id="flt-maxexp"
            type="number"
            min={0}
            max={30}
            value={values.maxExp || ''}
            onChange={(e) => setField('maxExp', e.target.value)}
            placeholder="5"
            className="min-h-[42px] w-full rounded-[8px] border border-border bg-surface px-3 text-sm text-navy"
          />
        </div>
      </div>

      <div>
        <label htmlFor="flt-skill" className="mb-1 block text-xs font-semibold text-navy">
          Skill Tag
        </label>
        <input
          id="flt-skill"
          type="text"
          value={values.skill || ''}
          onChange={(e) => setField('skill', e.target.value)}
          placeholder="e.g. sql, python, react"
          className="min-h-[42px] w-full rounded-[8px] border border-border bg-surface px-3 text-sm text-navy"
        />
      </div>

      <label className="flex items-center gap-2.5 text-sm text-navy cursor-pointer">
        <input
          type="checkbox"
          checked={values.closingSoon === 'true'}
          onChange={(e) => setField('closingSoon', e.target.checked ? 'true' : '')}
          className="h-4 w-4 rounded border-border text-primary"
        />
        Closing soon (next 2 days)
      </label>

      <div className="pt-2 flex flex-col gap-2">
        <button
          type="button"
          onClick={() => applyFilters()}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[8px] bg-primary text-sm font-semibold text-white hover:bg-primary-hover cursor-pointer"
        >
          <Filter className="h-4 w-4" /> Apply Filters
        </button>
        <button
          type="button"
          onClick={resetFilters}
          className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-[8px] border border-border bg-surface text-sm font-medium text-muted hover:text-navy hover:bg-slate-50 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Reset Filters
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile trigger */}
      <div className="mb-4 flex items-center gap-2 lg:hidden">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-navy"
        >
          <SlidersHorizontal className="h-4 w-4 text-primary" />
          Filters
          {activeCount > 0 && (
            <span className="rounded-full bg-primary px-2 py-0.5 text-xs text-white">
              {activeCount}
            </span>
          )}
        </button>
        {activeCount > 0 && (
          <button
            type="button"
            onClick={resetFilters}
            className="text-sm font-medium text-primary hover:underline"
          >
            Clear all
          </button>
        )}
      </div>

      {/* Desktop sidebar */}
      <aside
        aria-label="Job filters"
        className="hidden lg:block rounded-[12px] border border-border bg-surface p-5 h-fit sticky top-20"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-bold text-navy">Filter Opportunities</h2>
          {activeCount > 0 && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-medium text-primary hover:underline cursor-pointer"
            >
              Reset ({activeCount})
            </button>
          )}
        </div>
        {filterFormBody}
      </aside>

      {/* Mobile filter drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Filter jobs"
        >
          <div className="fixed inset-0 bg-navy/50" onClick={() => setDrawerOpen(false)} />
          <div className="fixed inset-y-0 right-0 flex w-[90vw] max-w-sm flex-col bg-surface shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <span className="font-heading font-bold text-navy">Filter Jobs</span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close filters"
                className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] text-muted hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">{filterFormBody}</div>
          </div>
        </div>
      )}
    </>
  );
}
