'use client';

import React, { useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/providers/AuthProvider';
import { hasAdminPermission } from '@/lib/permissions';

interface AnalyticsSummary {
  rangeDays: number;
  period: string;
  note: string;
  totals: {
    jobViews: number;
    resourceViews: number;
    totalPageViews: number;
    totalApplyClicks: number;
    totalDownloads: number;
    registeredUsers: number;
  };
  events: {
    jobViews: number;
    resourceViews: number;
    applyClicks: number;
    downloadClicks: number;
    searchQueries: number;
    preparePopupOpens: number;
    preparePopupContinues: number;
  };
  series: Array<{
    dayKey: string;
    pageViews: number;
    applyClicks: number;
    downloadClicks: number;
    searches: number;
  }>;
  topSources: Array<{ source: string; count: number }>;
  topSkills: Array<{ skill: string; count: number }>;
  topJobs: Array<{
    id: string;
    title: string;
    companyName: string;
    slug: string;
    views: number;
    applyClicks: number;
  }>;
  topCompanies: Array<{ name: string; jobsCount: number; views: number; applyClicks: number }>;
  topResources: Array<{
    id: string;
    title: string;
    slug: string;
    category: string;
    views: number;
    downloads: number;
  }>;
}

export default function AdminAnalyticsPage() {
  const { user } = useAuth();
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('monthly');
  const [data, setData] = useState<AnalyticsSummary | null>(null);

  useEffect(() => {
    void apiFetch<AnalyticsSummary>(`/admin/analytics?period=${period}`).then((res) => {
      if (res.ok && res.data) setData(res.data);
    });
  }, [period]);

  if (!hasAdminPermission(user, 'analytics.view')) {
    return (
      <div className="rounded-[12px] border border-red-200 bg-red-50 p-6 text-sm text-danger flex items-center gap-3">
        <ShieldAlert className="h-5 w-5" />
        <span>You do not have permission to view analytics (HTTP 403).</span>
      </div>
    );
  }

  if (!data) return <div className="text-sm text-muted">Loading analytics...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy">Analytics &amp; Performance Insights</h1>
          <p className="text-xs text-muted mt-1">{data.note}</p>
        </div>
        <div className="flex gap-1.5 rounded-[10px] border border-border bg-surface p-1">
          {(['daily', 'weekly', 'monthly'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`rounded-[8px] px-3.5 py-1.5 text-xs font-semibold capitalize cursor-pointer ${
                period === p ? 'bg-primary text-white' : 'text-muted hover:text-navy'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* All-time visitor/content totals */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: 'Total Page Views', val: data.totals.totalPageViews },
          { label: 'Job Views', val: data.totals.jobViews },
          { label: 'Resource Views', val: data.totals.resourceViews },
          { label: 'Total Apply Clicks', val: data.totals.totalApplyClicks },
          { label: 'Total Downloads', val: data.totals.totalDownloads },
          { label: 'Registered Users', val: data.totals.registeredUsers },
        ].map((item) => (
          <div key={item.label} className="rounded-[12px] border border-border bg-surface p-4">
            <div className="text-xs text-muted">{item.label}</div>
            <div className="mt-1 text-2xl font-extrabold text-navy">{item.val}</div>
          </div>
        ))}
      </div>

      {/* Period event metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          { label: `Apply Clicks (${period})`, val: data.events.applyClicks },
          { label: `Download Clicks (${period})`, val: data.events.downloadClicks },
          { label: `Searches (${period})`, val: data.events.searchQueries },
          { label: `Prep Popup Opens`, val: data.events.preparePopupOpens },
          { label: `Popup → Apply`, val: data.events.preparePopupContinues },
        ].map((item) => (
          <div key={item.label} className="rounded-[12px] border border-border bg-canvas p-4">
            <div className="text-xs text-muted">{item.label}</div>
            <div className="mt-1 text-xl font-bold text-primary">{item.val}</div>
          </div>
        ))}
      </div>

      {/* Traffic breakdown table */}
      {data.series.length > 0 && (
        <div className="rounded-[12px] border border-border bg-surface overflow-x-auto">
          <div className="border-b border-border px-5 py-3">
            <h2 className="text-base font-bold text-navy capitalize">{period} Activity Breakdown</h2>
          </div>
          <table className="w-full text-left text-sm">
            <thead className="bg-canvas text-xs uppercase text-muted">
              <tr>
                <th className="px-4 py-2.5">Date (IST)</th>
                <th className="px-4 py-2.5 text-right">Views</th>
                <th className="px-4 py-2.5 text-right">Apply Clicks</th>
                <th className="px-4 py-2.5 text-right">Downloads</th>
                <th className="px-4 py-2.5 text-right">Searches</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.series.map((row) => (
                <tr key={row.dayKey}>
                  <td className="px-4 py-2 font-mono text-xs text-navy">{row.dayKey}</td>
                  <td className="px-4 py-2 text-right">{row.pageViews}</td>
                  <td className="px-4 py-2 text-right font-semibold text-primary">{row.applyClicks}</td>
                  <td className="px-4 py-2 text-right text-accent">{row.downloadClicks}</td>
                  <td className="px-4 py-2 text-right text-muted">{row.searches}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Popular Jobs */}
        <div className="rounded-[12px] border border-border bg-surface p-5">
          <h2 className="text-base font-bold text-navy mb-3">Popular Jobs</h2>
          {data.topJobs.length === 0 ? (
            <p className="text-xs text-muted">No published job metrics yet.</p>
          ) : (
            <ul className="divide-y divide-border text-sm">
              {data.topJobs.map((j) => (
                <li key={j.id} className="py-2 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold text-navy truncate">{j.title}</div>
                    <div className="text-xs text-muted">{j.companyName}</div>
                  </div>
                  <div className="text-right text-xs shrink-0">
                    <div className="font-semibold text-primary">{j.applyClicks} clicks</div>
                    <div className="text-muted">{j.views} views</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Popular Companies */}
        <div className="rounded-[12px] border border-border bg-surface p-5">
          <h2 className="text-base font-bold text-navy mb-3">Popular Companies</h2>
          {data.topCompanies.length === 0 ? (
            <p className="text-xs text-muted">No company metrics yet.</p>
          ) : (
            <ul className="divide-y divide-border text-sm">
              {data.topCompanies.map((c) => (
                <li key={c.name} className="py-2 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-navy">{c.name}</div>
                    <div className="text-xs text-muted">{c.jobsCount} published job(s)</div>
                  </div>
                  <div className="text-right text-xs">
                    <div className="font-semibold text-primary">{c.applyClicks} clicks</div>
                    <div className="text-muted">{c.views} views</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Popular Resources */}
        <div className="rounded-[12px] border border-border bg-surface p-5">
          <h2 className="text-base font-bold text-navy mb-3">Popular Study Resources</h2>
          {data.topResources.length === 0 ? (
            <p className="text-xs text-muted">No resource metrics yet.</p>
          ) : (
            <ul className="divide-y divide-border text-sm">
              {data.topResources.map((r) => (
                <li key={r.id} className="py-2 flex items-center justify-between gap-3">
                  <div className="min-w-0 font-semibold text-navy truncate">{r.title}</div>
                  <div className="text-right text-xs shrink-0">
                    <div className="font-semibold text-accent">{r.downloads} downloads</div>
                    <div className="text-muted">{r.views} views</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Traffic Sources & Skills */}
        <div className="rounded-[12px] border border-border bg-surface p-5 space-y-5">
          <div>
            <h2 className="text-base font-bold text-navy mb-2">Top Traffic Sources</h2>
            {data.topSources.length === 0 ? (
              <p className="text-xs text-muted">No referral data yet.</p>
            ) : (
              <ul className="space-y-1.5 text-sm">
                {data.topSources.map((s) => (
                  <li key={s.source} className="flex justify-between">
                    <span className="text-text">{s.source}</span>
                    <span className="font-semibold text-navy">{s.count}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="border-t border-border pt-4">
            <h2 className="text-base font-bold text-navy mb-2">Popular Searched Skills</h2>
            {data.topSkills.length === 0 ? (
              <p className="text-xs text-muted">No search data yet.</p>
            ) : (
              <ul className="space-y-1.5 text-sm">
                {data.topSkills.map((s) => (
                  <li key={s.skill} className="flex justify-between">
                    <span className="text-text">{s.skill}</span>
                    <span className="font-semibold text-navy">{s.count}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
