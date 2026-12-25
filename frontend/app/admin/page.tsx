'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/providers/AuthProvider';
import { isOwner } from '@/lib/permissions';
import type { DashboardDTO } from '@/lib/types';
import { StatusPill } from '@/components/ui/primitives';
import { formatRelativeDate } from '@/lib/format';

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const ownerAccess = isOwner(user);
  const [data, setData] = useState<DashboardDTO | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    void apiFetch<DashboardDTO>('/admin/dashboard').then((res) => {
      if (res.ok && res.data) setData(res.data);
      else setError(res.error?.message || 'Unable to load dashboard.');
    });
  }, []);

  if (error) {
    return (
      <div className="rounded-[10px] border border-red-200 bg-red-50 p-4 text-sm text-danger">
        {error}
      </div>
    );
  }
  if (!data) {
    return <div className="text-sm text-muted">Loading dashboard...</div>;
  }

  const statCards = [
    { label: 'Active Published Jobs', value: data.jobs.active, accent: 'text-success' },
    { label: 'Drafts', value: data.jobs.drafts, accent: 'text-slate-700' },
    { label: 'Closing Soon (2d)', value: data.jobs.closingSoon, accent: 'text-warning' },
    { label: 'Expired / Archived', value: data.jobs.expired + data.jobs.archived, accent: 'text-danger' },
    { label: 'Published Resources', value: data.resources.published, accent: 'text-accent' },
    { label: 'Open Reports', value: data.openReports, accent: data.openReports > 0 ? 'text-danger' : 'text-navy' },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy">Editorial Dashboard</h1>
          <p className="mt-1 text-sm text-muted">
            Overview of jobs, preparation resources, reports, and aggregate click metrics.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/admin/jobs/new"
            className="inline-flex min-h-[40px] items-center rounded-[8px] bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            Create Job
          </Link>
          <Link
            href="/admin/resources/new"
            className="inline-flex min-h-[40px] items-center rounded-[8px] bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-hover"
          >
            Create Resource
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {statCards.map((c) => (
          <div
            key={c.label}
            className="rounded-[12px] border border-border bg-surface p-4"
          >
            <div className="text-xs font-medium text-muted">{c.label}</div>
            <div className={`mt-1.5 text-2xl font-extrabold ${c.accent}`}>{c.value}</div>
          </div>
        ))}
      </div>

      <div className={`grid grid-cols-1 gap-6 ${ownerAccess ? 'lg:grid-cols-[minmax(0,1fr)_360px]' : ''}`}>
        {/* Recent Jobs */}
        <section className="rounded-[12px] border border-border bg-surface overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
            <h2 className="text-base font-bold text-navy">Recent Job Updates</h2>
            <Link href="/admin/jobs" className="text-xs font-semibold text-primary hover:underline">
              Manage all
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-canvas text-xs uppercase text-muted">
                <tr>
                  <th className="px-4 py-2.5">Role</th>
                  <th className="px-4 py-2.5">State</th>
                  <th className="px-4 py-2.5 text-right">Views</th>
                  <th className="px-4 py-2.5 text-right">Apply Clicks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.recentJobs.map((j) => (
                  <tr key={j.id} className="hover:bg-canvas/60">
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/jobs/${j.id}/edit`}
                        className="font-semibold text-navy hover:text-primary"
                      >
                        {j.title}
                      </Link>
                      <div className="text-xs text-muted">{j.companyName}</div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill
                        status={j.editorialState === 'PUBLISHED' ? j.lifecycleStatus : j.editorialState}
                      />
                    </td>
                    <td className="px-4 py-3 text-right text-muted">{j.views}</td>
                    <td className="px-4 py-3 text-right font-medium text-navy">{j.applyClicks}</td>
                  </tr>
                ))}
                {data.recentJobs.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-muted">
                      No jobs created yet. Click &ldquo;Create Job&rdquo; to publish your first opening.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Recent Audit Activity (Owner only) */}
        {ownerAccess && (
        <section className="rounded-[12px] border border-border bg-surface">
          <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
            <h2 className="text-base font-bold text-navy">Recent Security &amp; Editorial Activity</h2>
            <Link href="/admin/security-logs" className="text-xs font-semibold text-primary hover:underline">
              View all
            </Link>
          </div>
          <ul className="divide-y divide-border">
            {data.recentActivity.map((a) => (
              <li key={a.id} className="px-5 py-3 text-xs">
                <p className="font-medium text-navy">{a.summary}</p>
                <p className="mt-0.5 text-muted">
                  {a.actorName} · {formatRelativeDate(a.createdAt)}
                </p>
              </li>
            ))}
            {data.recentActivity.length === 0 && (
              <li className="px-5 py-8 text-center text-xs text-muted">No recent activity yet.</li>
            )}
          </ul>
        </section>
        )}
      </div>
    </div>
  );
}
