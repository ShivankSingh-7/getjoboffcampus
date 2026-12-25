'use client';

import React, { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

interface AnalyticsSummary {
  rangeDays: number;
  note: string;
  events: {
    applyClicks: number;
    downloadClicks: number;
    searchQueries: number;
    preparePopupOpens: number;
    preparePopupContinues: number;
  };
  topSources: Array<{ source: string; count: number }>;
  topSkills: Array<{ skill: string; count: number }>;
  topJobs: Array<{ id: string; title: string; companyName: string; slug: string; views: number; applyClicks: number }>;
  topResources: Array<{ id: string; title: string; slug: string; views: number; downloads: number }>;
}

export default function AdminAnalyticsPage() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<AnalyticsSummary | null>(null);

  useEffect(() => {
    void apiFetch<AnalyticsSummary>(`/admin/analytics?days=${days}`).then((res) => {
      if (res.ok && res.data) setData(res.data);
    });
  }, [days]);

  if (!data) return <div className="text-sm text-muted">Loading analytics...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy">Aggregate Analytics</h1>
          <p className="text-xs text-muted mt-1">{data.note}</p>
        </div>
        <select
          value={String(days)}
          onChange={(e) => setDays(Number(e.target.value))}
          className="min-h-[40px] rounded-[8px] border border-border bg-surface px-3 text-sm"
        >
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
          <option value="90">Last 90 days</option>
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          { label: 'Apply Clicks', val: data.events.applyClicks },
          { label: 'Download Clicks', val: data.events.downloadClicks },
          { label: 'Searches', val: data.events.searchQueries },
          { label: 'Prep Popup Opens', val: data.events.preparePopupOpens },
          { label: 'Popup → Apply', val: data.events.preparePopupContinues },
        ].map((item) => (
          <div key={item.label} className="rounded-[12px] border border-border bg-surface p-4">
            <div className="text-xs text-muted">{item.label}</div>
            <div className="mt-1 text-2xl font-extrabold text-navy">{item.val}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-[12px] border border-border bg-surface p-5">
          <h2 className="text-base font-bold text-navy mb-3">Top Referral Sources</h2>
          {data.topSources.length === 0 ? (
            <p className="text-xs text-muted">No referral data yet.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {data.topSources.map((s) => (
                <li key={s.source} className="flex justify-between">
                  <span className="text-text">{s.source}</span>
                  <span className="font-semibold text-navy">{s.count}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-[12px] border border-border bg-surface p-5">
          <h2 className="text-base font-bold text-navy mb-3">Popular Searched Skills</h2>
          {data.topSkills.length === 0 ? (
            <p className="text-xs text-muted">No search data yet.</p>
          ) : (
            <ul className="space-y-2 text-sm">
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
  );
}
