'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { apiFetch } from '@/lib/api';
import type { UserDTO } from '@/lib/types';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Button, Input, MultiTagInput } from '@/components/ui/primitives';
import { ChangePasswordCard } from '@/components/account/ChangePasswordCard';
import { COMMON_BATCHES } from '@/lib/constants';

export default function PreferencesPage() {
  const { user, loading, setUserFromAuth, emailAlertsAvailable } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();

  const [displayName, setDisplayName] = useState('');
  const [skills, setSkills] = useState<string[]>([]);
  const [locations, setLocations] = useState<string[]>([]);
  const [batchYears, setBatchYears] = useState<number[]>([]);
  const [alertConsent, setAlertConsent] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
      return;
    }
    if (user) {
      setDisplayName(user.displayName);
      setSkills(user.preferences?.skills ?? []);
      setLocations(user.preferences?.preferredLocations ?? []);
      setBatchYears(user.preferences?.batchYears ?? []);
      setAlertConsent(Boolean(user.preferences?.alertConsent));
    }
  }, [user, loading, router]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await apiFetch<{ user: UserDTO }>('/me/preferences', {
      method: 'PATCH',
      body: JSON.stringify({
        displayName,
        skills,
        preferredLocations: locations,
        batchYears,
        alertConsent,
      }),
    });
    setSaving(false);
    if (res.ok && res.data?.user) {
      setUserFromAuth(res.data.user);
      showToast('Preferences saved.', 'success');
    } else {
      showToast(res.error?.message || 'Failed to save preferences.', 'error');
    }
  };

  if (loading || !user) {
    return <div className="container-portal py-12 text-sm text-muted">Loading...</div>;
  }

  return (
    <section className="container-portal py-8 sm:py-10">
      <Breadcrumbs
        items={[
          { label: 'Home', href: '/' },
          { label: 'Account', href: '/account' },
          { label: 'Preferences' },
        ]}
      />

      <div className="mx-auto max-w-2xl space-y-6">
      <form
        onSubmit={handleSave}
        className="rounded-[12px] border border-border bg-surface p-6 sm:p-8 space-y-6"
      >
        <div>
          <h1 className="text-2xl font-extrabold text-navy">Career Preferences</h1>
          <p className="mt-1 text-sm text-muted">
            Personalize your in-app matching jobs feed.
          </p>
        </div>

        <Input
          label="Display Name"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          required
          minLength={2}
        />

        <MultiTagInput
          label="Skills of Interest"
          values={skills}
          onChange={setSkills}
          suggestions={['java', 'python', 'javascript', 'react', 'sql', 'dsa', 'node.js', 'aws']}
        />

        <MultiTagInput
          label="Preferred Locations"
          values={locations}
          onChange={setLocations}
          suggestions={['Bengaluru', 'Hyderabad', 'Pune', 'Mumbai', 'Delhi NCR', 'Remote']}
        />

        <div>
          <label className="mb-1.5 block text-sm font-medium text-navy">Batch Years</label>
          <div className="flex flex-wrap gap-2">
            {COMMON_BATCHES.map((yr) => {
              const active = batchYears.includes(yr);
              return (
                <button
                  key={yr}
                  type="button"
                  onClick={() =>
                    setBatchYears((prev) =>
                      prev.includes(yr) ? prev.filter((x) => x !== yr) : [...prev, yr]
                    )
                  }
                  className={`rounded-full border px-3.5 py-1.5 text-sm font-medium cursor-pointer ${
                    active
                      ? 'border-primary bg-primary text-white'
                      : 'border-border bg-canvas text-navy hover:border-primary'
                  }`}
                >
                  {yr}
                </button>
              );
            })}
          </div>
        </div>

        <label className="flex items-start gap-3 rounded-[10px] border border-border bg-canvas p-4 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={alertConsent}
            onChange={(e) => setAlertConsent(e.target.checked)}
            className="mt-1 h-4 w-4 rounded border-border text-primary"
          />
          <span>
            <strong className="text-navy block">Job alert opt-in</strong>
            <span className="text-muted">
              {emailAlertsAvailable
                ? 'Receive email notifications when matching jobs are published.'
                : 'Email sending is not yet configured on this server. Your consent is saved for when email alerts are enabled.'}
            </span>
          </span>
        </label>

        <Button type="submit" loading={saving}>
          Save Preferences
        </Button>
      </form>

      <ChangePasswordCard />
      </div>
    </section>
  );
}
