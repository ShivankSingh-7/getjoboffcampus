'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/providers/AuthProvider';
import { isOwner } from '@/lib/permissions';
import { formatDateIST, formatRelativeDate } from '@/lib/format';

interface AuditRow {
  id: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  isSensitive: boolean;
  createdAt: string;
}

export default function OwnerSecurityLogsPage() {
  const { user } = useAuth();
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [filterType, setFilterType] = useState<'all' | 'security'>('all');
  const [loading, setLoading] = useState(true);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    const res = await apiFetch<AuditRow[]>(`/admin/audit-logs?type=${filterType}`);
    if (res.ok && Array.isArray(res.data)) setLogs(res.data);
    setLoading(false);
  }, [filterType]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  if (!isOwner(user)) {
    return (
      <div className="rounded-[12px] border border-red-200 bg-red-50 p-6 text-sm text-danger flex items-center gap-3">
        <ShieldAlert className="h-5 w-5" />
        <span>Owner access required (HTTP 403). Admins cannot view security logs.</span>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy">Security &amp; Activity Logs</h1>
          <p className="text-sm text-muted">
            Owner-exclusive audit trail of logins, permission changes, deletions, ad configs, and exports.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setFilterType('all')}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
              filterType === 'all'
                ? 'border-primary bg-primary text-white'
                : 'border-border bg-surface text-navy'
            }`}
          >
            All Activity
          </button>
          <button
            type="button"
            onClick={() => setFilterType('security')}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
              filterType === 'security'
                ? 'border-danger bg-danger text-white'
                : 'border-border bg-surface text-navy'
            }`}
          >
            Sensitive Security Events
          </button>
        </div>
      </div>

      <div className="rounded-[12px] border border-border bg-surface overflow-x-auto">
        <table className="w-full text-left text-sm min-w-[760px]">
          <thead className="bg-canvas text-xs uppercase text-muted border-b border-border">
            <tr>
              <th className="px-4 py-3">Time</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Summary</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-muted">
                  Loading audit logs...
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-muted">
                  No log entries found.
                </td>
              </tr>
            ) : (
              logs.map((l) => (
                <tr key={l.id} className="hover:bg-canvas/50">
                  <td className="px-4 py-3 text-xs text-muted whitespace-nowrap">
                    <div>{formatRelativeDate(l.createdAt)}</div>
                    <div className="text-[11px]">{formatDateIST(l.createdAt)}</div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div className="font-semibold text-navy">{l.actorName}</div>
                    <div className="text-muted">{l.actorRole}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-mono font-semibold ${
                        l.isSensitive
                          ? 'bg-red-50 text-danger'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {l.action}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-text">{l.summary}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
