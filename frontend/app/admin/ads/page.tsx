'use client';

import React, { useEffect, useState } from 'react';
import { Info, Megaphone, ShieldAlert } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/providers/AuthProvider';
import { hasAdminPermission } from '@/lib/permissions';
import { Button, Input } from '@/components/ui/primitives';
import { useToast } from '@/components/providers/ToastProvider';

interface AdsConfigState {
  enabled: boolean;
  publisherId: string;
  unitIds: {
    jobListInline: string;
    jobDetailMid: string;
    jobDetailBottom: string;
    resourceDetailInline: string;
    sidebarBanner: string;
  };
  placements: {
    jobListInline: boolean;
    jobDetailMid: boolean;
    jobDetailBottom: boolean;
    resourceDetailInline: boolean;
    sidebarBanner: boolean;
  };
  serverEnvEnabled?: boolean;
  reportingConnected?: boolean;
  note?: string;
}

const PLACEMENT_META: Array<{
  key: keyof AdsConfigState['placements'];
  label: string;
  description: string;
}> = [
  {
    key: 'jobListInline',
    label: 'Job Listing Inline Slot',
    description: 'Non-intrusive reserved space between listing cards.',
  },
  {
    key: 'jobDetailMid',
    label: 'Job Detail Mid-Article Slot',
    description: 'Shown below description sections, never blocking Apply Now.',
  },
  {
    key: 'jobDetailBottom',
    label: 'Job Detail Bottom Slot',
    description: 'Below similar opportunities and disclaimer.',
  },
  {
    key: 'resourceDetailInline',
    label: 'Study Resource Inline Slot',
    description: 'Below the article body or PDF preview block.',
  },
  {
    key: 'sidebarBanner',
    label: 'Desktop Sidebar Banner',
    description: 'Right rail banner on wide screens only.',
  },
];

export default function AdminAdsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [cfg, setCfg] = useState<AdsConfigState | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void apiFetch<AdsConfigState>('/admin/ads').then((res) => {
      if (res.ok && res.data) setCfg(res.data);
    });
  }, []);

  if (!hasAdminPermission(user, 'ads.manage')) {
    return (
      <div className="rounded-[12px] border border-red-200 bg-red-50 p-6 text-sm text-danger flex items-center gap-3">
        <ShieldAlert className="h-5 w-5" />
        <span>You do not have permission to manage advertisements (HTTP 403).</span>
      </div>
    );
  }

  if (!cfg) return <div className="text-sm text-muted">Loading advertisement configuration...</div>;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !window.confirm(
        `Save advertisement configuration (Ads ${cfg.enabled ? 'ENABLED' : 'DISABLED'})? This change is recorded in the audit log.`
      )
    ) {
      return;
    }
    setSaving(true);
    const res = await apiFetch('/admin/ads', {
      method: 'PUT',
      body: JSON.stringify({
        enabled: cfg.enabled,
        publisherId: cfg.publisherId.trim(),
        unitIds: cfg.unitIds,
        placements: cfg.placements,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      showToast(res.error?.message || 'Failed to update advertisement settings.', 'error');
      return;
    }
    showToast('Advertisement settings saved and audited.', 'success');
  };

  return (
    <form onSubmit={handleSave} className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-primary-soft text-primary">
          <Megaphone className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-extrabold text-navy">Advertisements &amp; AdSense</h1>
          <p className="text-sm text-muted">
            Manage AdSense publisher ID, ad unit IDs, and placement slots.
          </p>
        </div>
      </div>

      <div className="rounded-[10px] border border-blue-200 bg-primary-soft p-4 text-xs text-navy flex items-start gap-2.5">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <div className="space-y-1">
          <p>
            <strong>Account Ownership &amp; Payouts:</strong> Google AdSense account ownership, banking details, tax info, and payout settings remain strictly outside this website dashboard.
          </p>
          {!cfg.serverEnvEnabled && (
            <p className="text-warning font-semibold">
              Note: Server flag ADSENSE_ENABLED is currently false, so live ad scripts will stay suppressed until enabled in deployment environment.
            </p>
          )}
        </div>
      </div>

      <div className="rounded-[12px] border border-border bg-surface p-6 space-y-4">
        <label className="flex items-center gap-3 text-sm font-semibold text-navy cursor-pointer">
          <input
            type="checkbox"
            checked={cfg.enabled}
            onChange={(e) => setCfg({ ...cfg, enabled: e.target.checked })}
            className="h-4 w-4 accent-primary"
          />
          Enable advertisements globally across authorized slots
        </label>

        <Input
          label="AdSense Publisher ID"
          value={cfg.publisherId}
          onChange={(e) => setCfg({ ...cfg, publisherId: e.target.value })}
          placeholder="ca-pub-1234567890123456"
          hint="Format: ca-pub- followed by 10–20 digits."
        />
      </div>

      <div className="rounded-[12px] border border-border bg-surface p-6 space-y-4">
        <h2 className="text-base font-bold text-navy border-b border-border pb-2">
          Ad Placements &amp; Unit IDs
        </h2>
        <div className="space-y-4">
          {PLACEMENT_META.map(({ key, label, description }) => (
            <div
              key={key}
              className="rounded-[10px] border border-border bg-canvas p-4 grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_220px] sm:items-center"
            >
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfg.placements[key]}
                  onChange={(e) =>
                    setCfg({
                      ...cfg,
                      placements: { ...cfg.placements, [key]: e.target.checked },
                    })
                  }
                  className="mt-1 h-4 w-4 accent-primary"
                />
                <div>
                  <div className="text-sm font-semibold text-navy">{label}</div>
                  <div className="text-xs text-muted">{description}</div>
                </div>
              </label>
              <Input
                placeholder="Ad Unit ID (optional)"
                value={cfg.unitIds[key]}
                onChange={(e) =>
                  setCfg({
                    ...cfg,
                    unitIds: { ...cfg.unitIds, [key]: e.target.value },
                  })
                }
              />
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-[12px] border border-border bg-surface p-6">
        <h2 className="text-base font-bold text-navy">Ad Performance &amp; Revenue Reports</h2>
        <p className="mt-1.5 text-sm text-muted">
          {cfg.reportingConnected
            ? 'Connected to Google AdSense Management API.'
            : 'Revenue reporting is not connected yet. Once your AdSense account is approved and the AdSense Management API integration is configured, performance and revenue metrics will appear here.'}
        </p>
      </div>

      <Button type="submit" loading={saving}>
        Save Advertisement Configuration
      </Button>
    </form>
  );
}
