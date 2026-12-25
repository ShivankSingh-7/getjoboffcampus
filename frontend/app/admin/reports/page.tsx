'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { formatDateIST } from '@/lib/format';
import { Button } from '@/components/ui/primitives';
import { useToast } from '@/components/providers/ToastProvider';

interface ReportRow {
  id: string;
  jobSlug: string;
  reason: string;
  message: string;
  contactEmail: string;
  status: 'OPEN' | 'RESOLVED' | 'DISMISSED';
  createdAt: string;
}

export default function AdminReportsPage() {
  const { showToast } = useToast();
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [filter, setFilter] = useState('OPEN');

  const loadReports = useCallback(async () => {
    const qs = filter ? `?status=${filter}` : '';
    const res = await apiFetch<ReportRow[]>(`/admin/reports${qs}`);
    if (res.ok && Array.isArray(res.data)) setReports(res.data);
  }, [filter]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const updateStatus = async (id: string, status: 'RESOLVED' | 'DISMISSED') => {
    const res = await apiFetch(`/admin/reports/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      showToast(`Report marked ${status.toLowerCase()}.`, 'success');
      void loadReports();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy">Job Reports</h1>
          <p className="text-sm text-muted">Review reader reports for expired, inaccurate, or suspicious listings.</p>
        </div>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="min-h-[40px] rounded-[8px] border border-border bg-surface px-3 text-sm"
        >
          <option value="OPEN">Open Reports</option>
          <option value="RESOLVED">Resolved</option>
          <option value="DISMISSED">Dismissed</option>
          <option value="">All</option>
        </select>
      </div>

      <div className="space-y-3">
        {reports.length === 0 ? (
          <div className="rounded-[12px] border border-border bg-surface p-8 text-center text-sm text-muted">
            No reports in this view.
          </div>
        ) : (
          reports.map((r) => (
            <div key={r.id} className="rounded-[12px] border border-border bg-surface p-5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="rounded-full bg-red-50 px-2.5 py-0.5 font-semibold text-danger capitalize">
                    {r.reason.replace('_', ' ')}
                  </span>
                  <span className="text-muted">{formatDateIST(r.createdAt)}</span>
                  {r.jobSlug && <code className="text-xs text-primary">/jobs/{r.jobSlug}</code>}
                </div>
                <span className="text-xs font-semibold text-navy">{r.status}</span>
              </div>
              <p className="text-sm text-text">{r.message}</p>
              {r.contactEmail && (
                <p className="text-xs text-muted">Contact: {r.contactEmail}</p>
              )}
              {r.status === 'OPEN' && (
                <div className="flex gap-2 pt-2">
                  <Button size="sm" onClick={() => void updateStatus(r.id, 'RESOLVED')}>
                    Mark Resolved
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => void updateStatus(r.id, 'DISMISSED')}>
                    Dismiss
                  </Button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
