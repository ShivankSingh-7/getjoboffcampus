'use client';

import React, { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { Button, Input, MultiTagInput } from '@/components/ui/primitives';
import { ChangePasswordCard } from '@/components/account/ChangePasswordCard';
import { useToast } from '@/components/providers/ToastProvider';

interface SettingsForm {
  siteName: string;
  contactEmail: string;
  socialLinks: {
    whatsapp: string;
    telegram: string;
    youtube: string;
    instagram: string;
  };
  jobCategories: string[];
  popularSkills: string[];
  adsEnabled: boolean;
  adsenseClientId: string;
}

export default function AdminSettingsPage() {
  const { showToast } = useToast();
  const [form, setForm] = useState<SettingsForm | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void apiFetch<SettingsForm>('/admin/settings').then((res) => {
      if (res.ok && res.data) {
        setForm({
          siteName: res.data.siteName || 'Get Jobs Offcampus',
          contactEmail: res.data.contactEmail || '',
          socialLinks: {
            whatsapp: res.data.socialLinks?.whatsapp || '',
            telegram: res.data.socialLinks?.telegram || '',
            youtube: res.data.socialLinks?.youtube || '',
            instagram: res.data.socialLinks?.instagram || '',
          },
          jobCategories: res.data.jobCategories ?? [],
          popularSkills: res.data.popularSkills ?? [],
          adsEnabled: Boolean(res.data.adsEnabled),
          adsenseClientId: res.data.adsenseClientId || '',
        });
      }
    });
  }, []);

  if (!form) return <div className="text-sm text-muted">Loading settings...</div>;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await apiFetch('/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(form),
    });
    setSaving(false);
    if (res.ok) showToast('Settings saved.', 'success');
    else showToast(res.error?.message || 'Failed to save settings.', 'error');
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
    <form onSubmit={handleSave} className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-navy">Site Settings</h1>
        <p className="text-sm text-muted">Non-secret public configuration. Secrets belong strictly in environment variables.</p>
      </div>

      <div className="rounded-[12px] border border-border bg-surface p-6 space-y-4">
        <Input
          label="Site Name"
          value={form.siteName}
          onChange={(e) => setForm({ ...form, siteName: e.target.value })}
        />
        <Input
          label="Public Contact Email"
          type="email"
          value={form.contactEmail}
          onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
        />
      </div>

      <div className="rounded-[12px] border border-border bg-surface p-6 space-y-4">
        <h2 className="text-base font-bold text-navy">Community Channels (HTTPS URLs only)</h2>
        <Input
          label="WhatsApp Channel"
          type="url"
          value={form.socialLinks.whatsapp}
          onChange={(e) =>
            setForm({ ...form, socialLinks: { ...form.socialLinks, whatsapp: e.target.value } })
          }
        />
        <Input
          label="Telegram Channel"
          type="url"
          value={form.socialLinks.telegram}
          onChange={(e) =>
            setForm({ ...form, socialLinks: { ...form.socialLinks, telegram: e.target.value } })
          }
        />
        <Input
          label="YouTube Channel"
          type="url"
          value={form.socialLinks.youtube}
          onChange={(e) =>
            setForm({ ...form, socialLinks: { ...form.socialLinks, youtube: e.target.value } })
          }
          placeholder="Leave blank until owner provides real URL"
        />
        <Input
          label="Instagram Profile"
          type="url"
          value={form.socialLinks.instagram}
          onChange={(e) =>
            setForm({ ...form, socialLinks: { ...form.socialLinks, instagram: e.target.value } })
          }
          placeholder="Leave blank until owner provides real URL"
        />
      </div>

      <div className="rounded-[12px] border border-border bg-surface p-6 space-y-4">
        <MultiTagInput
          label="Job Categories"
          values={form.jobCategories}
          onChange={(next) => setForm({ ...form, jobCategories: next })}
        />
        <MultiTagInput
          label="Popular Skills"
          values={form.popularSkills}
          onChange={(next) => setForm({ ...form, popularSkills: next })}
        />
      </div>

      <div className="rounded-[12px] border border-border bg-surface p-6 space-y-3">
        <h2 className="text-base font-bold text-navy">Future AdSense Flag (Keep Disabled Until Approved)</h2>
        <label className="flex items-center gap-2 text-sm text-navy">
          <input
            type="checkbox"
            checked={form.adsEnabled}
            onChange={(e) => setForm({ ...form, adsEnabled: e.target.checked })}
            className="h-4 w-4"
          />
          Enable AdSense reserved spaces (also requires server env ADSENSE_ENABLED=true)
        </label>
        <Input
          label="AdSense Client ID (optional)"
          value={form.adsenseClientId}
          onChange={(e) => setForm({ ...form, adsenseClientId: e.target.value })}
          placeholder="ca-pub-..."
        />
      </div>

      <Button type="submit" loading={saving}>
        Save Settings
      </Button>
    </form>

    <ChangePasswordCard />
    </div>
  );
}
