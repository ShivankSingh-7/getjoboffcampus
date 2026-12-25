'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bookmark, LogOut, Settings, Trash2 } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { apiFetch } from '@/lib/api';
import type { JobCardDTO } from '@/lib/types';
import { JobCard } from '@/components/jobs/JobCard';
import { Button, EmptyState } from '@/components/ui/primitives';

export default function AccountPage() {
  const { user, loading, logout, savedIds, emailAlertsAvailable } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  const [matches, setMatches] = useState<JobCardDTO[]>([]);
  const [hasPrefs, setHasPrefs] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
      return;
    }
    if (user) {
      void apiFetch<{ jobs: JobCardDTO[]; hasPreferences: boolean }>('/me/matches').then((res) => {
        if (res.ok && res.data) {
          setMatches(res.data.jobs);
          setHasPrefs(res.data.hasPreferences);
        }
      });
    }
  }, [user, loading, router]);

  if (loading || !user) {
    return <div className="container-portal py-12 text-sm text-muted">Loading account...</div>;
  }

  const handleRevokeAll = async () => {
    const res = await apiFetch('/auth/logout-all', { method: 'POST' });
    if (res.ok) {
      showToast('Signed out of all sessions.', 'success');
      router.push('/');
      window.location.reload();
    }
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm('Permanently delete your account and all saved bookmarks? This cannot be undone.')) {
      return;
    }
    const res = await apiFetch('/auth/me', { method: 'DELETE' });
    if (res.ok) {
      showToast('Account deleted.', 'info');
      router.push('/');
      window.location.reload();
    } else {
      showToast(res.error?.message || 'Could not delete account.', 'error');
    }
  };

  return (
    <section className="container-portal py-8 sm:py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-6">
        <div>
          <h1 className="text-3xl font-extrabold text-navy">Welcome, {user.displayName}</h1>
          <p className="mt-1 text-sm text-muted">{user.email}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/account/saved"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-navy hover:bg-slate-50"
          >
            <Bookmark className="h-4 w-4 text-primary" /> Saved ({savedIds.size})
          </Link>
          <Link
            href="/account/preferences"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-navy hover:bg-slate-50"
          >
            <Settings className="h-4 w-4 text-muted" /> Preferences
          </Link>
        </div>
      </div>

      {!emailAlertsAvailable && (
        <div className="mt-6 rounded-[10px] border border-blue-200 bg-primary-soft px-4 py-3 text-sm text-navy">
          Email alerts are currently disabled (no email provider configured). You can still use this in-app matching view based on your saved skills and batch year.
        </div>
      )}

      <div className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-navy">
            {hasPrefs ? 'Jobs Matching Your Preferences' : 'Latest Active Jobs'}
          </h2>
          <Link href="/account/preferences" className="text-sm font-semibold text-primary hover:underline">
            Edit Preferences
          </Link>
        </div>

        {matches.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {matches.map((j) => (
              <JobCard key={j.id} job={j} />
            ))}
          </div>
        ) : (
          <EmptyState
            title="No matching active openings right now"
            description="Try adding more skills in Preferences or browse all active jobs."
            action={
              <Link
                href="/jobs"
                className="inline-flex min-h-[42px] items-center rounded-[8px] bg-primary px-4 text-sm font-semibold text-white"
              >
                Browse Jobs
              </Link>
            }
          />
        )}
      </div>

      {/* Security & Account Actions */}
      <div className="mt-12 rounded-[12px] border border-border bg-surface p-6">
        <h2 className="text-lg font-bold text-navy">Session &amp; Privacy</h2>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button
            variant="outline"
            onClick={async () => {
              await logout();
              router.push('/');
            }}
          >
            <LogOut className="h-4 w-4" /> Sign Out
          </Button>
          <Button variant="outline" onClick={handleRevokeAll}>
            Revoke All Sessions
          </Button>
          {user.role === 'USER' && (
            <Button variant="danger" onClick={handleDeleteAccount}>
              <Trash2 className="h-4 w-4" /> Delete Account
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
