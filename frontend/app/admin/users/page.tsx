'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { KeyRound, Search, ShieldAlert, Trash2, UserCheck, UserX } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/providers/AuthProvider';
import { isOwner } from '@/lib/permissions';
import { useToast } from '@/components/providers/ToastProvider';
import { formatDateIST } from '@/lib/format';

interface RegisteredUserRow {
  id: string;
  displayName: string;
  email: string;
  isActive: boolean;
  bookmarkCount: number;
  lastLoginAt: string | null;
  createdAt: string;
}

export default function OwnerUsersPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [users, setUsers] = useState<RegisteredUserRow[]>([]);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (status) params.set('status', status);
    const res = await apiFetch<RegisteredUserRow[]>(`/admin/owner/users?${params.toString()}`);
    if (res.ok && Array.isArray(res.data)) setUsers(res.data);
    setLoading(false);
  }, [q, status]);

  useEffect(() => {
    const t = window.setTimeout(() => void loadUsers(), 200);
    return () => window.clearTimeout(t);
  }, [loadUsers]);

  if (!isOwner(user)) {
    return (
      <div className="rounded-[12px] border border-red-200 bg-red-50 p-6 text-sm text-danger flex items-center gap-3">
        <ShieldAlert className="h-5 w-5" />
        <span>Owner access required (HTTP 403).</span>
      </div>
    );
  }

  const toggleSuspend = async (u: RegisteredUserRow) => {
    const suspend = u.isActive;
    if (!window.confirm(`${suspend ? 'Suspend' : 'Reactivate'} user "${u.email}"?`)) return;
    const res = await apiFetch(`/admin/owner/users/${u.id}/suspend`, {
      method: 'PATCH',
      body: JSON.stringify({ suspended: suspend }),
    });
    if (res.ok) {
      showToast(suspend ? 'User suspended.' : 'User reactivated.', 'success');
      void loadUsers();
    } else showToast(res.error?.message || 'Failed.', 'error');
  };

  const revokeSessions = async (u: RegisteredUserRow) => {
    if (!window.confirm(`Revoke all active sessions for "${u.email}"?`)) return;
    const res = await apiFetch(`/admin/owner/users/${u.id}/revoke-sessions`, { method: 'POST' });
    if (res.ok) showToast('User sessions revoked.', 'success');
  };

  const removeUser = async (u: RegisteredUserRow) => {
    if (!window.confirm(`Permanently delete user "${u.email}" and their bookmarks?`)) return;
    const res = await apiFetch(`/admin/owner/users/${u.id}`, { method: 'DELETE' });
    if (res.ok) {
      showToast('User deleted.', 'info');
      void loadUsers();
    } else showToast(res.error?.message || 'Failed.', 'error');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-navy">Registered Users</h1>
        <p className="text-sm text-muted">Owner-exclusive management of optional student/reader accounts.</p>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name or email..."
            className="min-h-[42px] w-full rounded-[8px] border border-border bg-surface pl-9 pr-3 text-sm"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="min-h-[42px] rounded-[8px] border border-border bg-surface px-3 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      <div className="rounded-[12px] border border-border bg-surface overflow-x-auto">
        <table className="w-full text-left text-sm min-w-[700px]">
          <thead className="bg-canvas text-xs uppercase text-muted border-b border-border">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Bookmarks</th>
              <th className="px-4 py-3">Joined</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-muted">
                  Loading users...
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-muted">
                  No registered users found.
                </td>
              </tr>
            ) : (
              users.map((u) => (
                <tr key={u.id} className="hover:bg-canvas/50">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-navy">{u.displayName}</div>
                    <div className="text-xs text-muted">{u.email}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        u.isActive ? 'bg-green-50 text-success' : 'bg-red-50 text-danger'
                      }`}
                    >
                      {u.isActive ? 'Active' : 'Suspended'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right text-muted">{u.bookmarkCount}</td>
                  <td className="px-4 py-3 text-xs text-muted">{formatDateIST(u.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => void revokeSessions(u)}
                        title="Revoke sessions"
                        className="rounded-[6px] border border-border p-1.5 text-muted hover:bg-slate-100 cursor-pointer"
                      >
                        <KeyRound className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleSuspend(u)}
                        title={u.isActive ? 'Suspend' : 'Reactivate'}
                        className="rounded-[6px] border border-border p-1.5 text-navy hover:bg-slate-100 cursor-pointer"
                      >
                        {u.isActive ? (
                          <UserX className="h-4 w-4 text-warning" />
                        ) : (
                          <UserCheck className="h-4 w-4 text-success" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeUser(u)}
                        title="Delete user"
                        className="rounded-[6px] border border-red-200 bg-red-50 p-1.5 text-danger hover:bg-red-100 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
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
