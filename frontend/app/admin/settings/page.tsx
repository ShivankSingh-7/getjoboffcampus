'use client';

import React, { useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/providers/AuthProvider';
import { isOwner } from '@/lib/permissions';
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
  const { user } = useAuth();
  const { showToast } = useToast();
  const [form, setForm] = useState<SettingsForm | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOwner(user)) return;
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
  }, [user]);

  if (!isOwner(user)) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="rounded-[12px] border border-red-200 bg-red-50 p-6 text-sm text-danger flex items-center gap-3">
          <ShieldAlert className="h-5 w-5 shrink-0" />
          <div>
            <p className="font-bold">Owner access required (HTTP 403)</p>
            <p className="mt-0.5">
              Website-wide branding, settings, and social links can only be modified by the Owner. To change your own password, use the form below or open <strong>My Profile</strong>.
            </p>
          </div>
        </div>
        <ChangePasswordCard />
      </div>
    );
  }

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

      <div className="rounded-[12px] border border-border bg-surface p-6 text-sm text-muted">
        Advertisement / AdSense configuration is managed under <strong className="text-navy">Advertisements</strong> in the sidebar.
      </div>

      <Button type="submit" loading={saving}>
        Save Settings
      </Button>
    </form>

    <ChangePasswordCard />
    </div>
  );
}
