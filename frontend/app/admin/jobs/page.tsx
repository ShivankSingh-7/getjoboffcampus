'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Copy, ExternalLink, Plus, Search, Trash2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/providers/AuthProvider';
import { hasAdminPermission } from '@/lib/permissions';
import type { JobDetailDTO } from '@/lib/types';
import { StatusPill } from '@/components/ui/primitives';
import { formatDateIST } from '@/lib/format';
import { useToast } from '@/components/providers/ToastProvider';

export default function AdminJobsListPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canDelete = hasAdminPermission(user, 'jobs.delete');
  const [jobs, setJobs] = useState<JobDetailDTO[]>([]);
  const [q, setQ] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ limit: '50' });
    if (q.trim()) params.set('q', q.trim());
    if (stateFilter) params.set('state', stateFilter);
    const res = await apiFetch<JobDetailDTO[]>(`/admin/jobs?${params.toString()}`);
    if (res.ok && Array.isArray(res.data)) setJobs(res.data);
    setLoading(false);
  }, [q, stateFilter]);

  useEffect(() => {
    const t = window.setTimeout(() => void loadJobs(), 200);
    return () => window.clearTimeout(t);
  }, [loadJobs]);

  const copyLink = async (slug: string) => {
    await navigator.clipboard.writeText(`${window.location.origin}/jobs/${slug}`);
    showToast('Job share URL copied.', 'success');
  };

  const handleDeleteJob = async (job: JobDetailDTO) => {
    if (
      !window.confirm(
        `Permanently delete job "${job.title}" (${job.company.name})? This action cannot be undone and will be logged.`
      )
    ) {
      return;
    }
    const res = await apiFetch(`/admin/jobs/${job.id}`, { method: 'DELETE' });
    if (!res.ok) {
      showToast(res.error?.message || 'Could not delete job.', 'error');
      return;
    }
    showToast('Job permanently deleted.', 'info');
    void loadJobs();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy">Manage Jobs</h1>
          <p className="text-sm text-muted">Draft, publish, edit, copy share links, or expire openings.</p>
        </div>
        <Link
          href="/admin/jobs/new"
          className="inline-flex min-h-[42px] items-center gap-2 rounded-[8px] bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
        >
          <Plus className="h-4 w-4" /> New Job
        </Link>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search title, company, slug..."
            className="min-h-[42px] w-full rounded-[8px] border border-border bg-surface pl-9 pr-3 text-sm"
          />
        </div>
        <select
          value={stateFilter}
          onChange={(e) => setStateFilter(e.target.value)}
          className="min-h-[42px] rounded-[8px] border border-border bg-surface px-3 text-sm"
        >
          <option value="">All Editorial States</option>
          <option value="DRAFT">Draft</option>
          <option value="SCHEDULED">Scheduled</option>
          <option value="PUBLISHED">Published</option>
          <option value="WITHDRAWN">Withdrawn</option>
        </select>
      </div>

      <div className="rounded-[12px] border border-border bg-surface overflow-x-auto">
        <table className="w-full text-left text-sm min-w-[720px]">
          <thead className="bg-canvas text-xs uppercase text-muted border-b border-border">
            <tr>
              <th className="px-4 py-3">Role &amp; Company</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Deadline</th>
              <th className="px-4 py-3 text-right">Views</th>
              <th className="px-4 py-3 text-right">Clicks</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-muted">
                  Loading jobs...
                </td>
              </tr>
            ) : jobs.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-muted">
                  No jobs match your filters.
                </td>
              </tr>
            ) : (
              jobs.map((j) => (
                <tr key={j.id} className="hover:bg-canvas/50">
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/jobs/${j.id}/edit`}
                      className="font-semibold text-navy hover:text-primary"
                    >
                      {j.title}
                    </Link>
                    <div className="text-xs text-muted">{j.company.name}</div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusPill
                      status={j.editorialState === 'PUBLISHED' ? j.lifecycleStatus : j.editorialState ?? 'DRAFT'}
                    />
                  </td>
                  <td className="px-4 py-3 text-xs text-muted">
                    {j.deadlineMode === 'SPECIFIC_DATE' && j.deadlineAt
                      ? formatDateIST(j.deadlineAt)
                      : j.deadlineMode === 'OPEN_UNTIL_FILLED'
                        ? 'Open'
                        : 'Not disclosed'}
                  </td>
                  <td className="px-4 py-3 text-right text-muted">{j.stats?.views ?? 0}</td>
                  <td className="px-4 py-3 text-right font-medium text-navy">
                    {j.stats?.applyClicks ?? 0}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void copyLink(j.slug)}
                        title="Copy share link"
                        className="rounded p-1.5 text-muted hover:bg-slate-100 hover:text-navy cursor-pointer"
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                      {j.editorialState === 'PUBLISHED' && (
                        <Link
                          href={`/jobs/${j.slug}`}
                          target="_blank"
                          title="Open live page"
                          className="rounded p-1.5 text-muted hover:bg-slate-100 hover:text-primary"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </Link>
                      )}
                      <Link
                        href={`/admin/jobs/${j.id}/edit`}
                        className="rounded-[6px] border border-border px-2.5 py-1 text-xs font-semibold text-navy hover:bg-slate-50"
                      >
                        Edit
                      </Link>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteJob(j)}
                          title="Permanently delete job"
                          className="rounded p-1.5 text-danger hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
