'use client';

import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { apiFetch } from '@/lib/api';
import type { UserDTO } from '@/lib/types';
import { Button, Input } from '@/components/ui/primitives';
import { ChangePasswordCard } from '@/components/account/ChangePasswordCard';
import { useToast } from '@/components/providers/ToastProvider';

export default function AdminProfilePage() {
  const { user, setUserFromAuth } = useAuth();
  const { showToast } = useToast();
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [saving, setSaving] = useState(false);

  if (!user) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await apiFetch<{ user: UserDTO }>('/me/preferences', {
      method: 'PATCH',
      body: JSON.stringify({ displayName: displayName.trim() }),
    });
    setSaving(false);
    if (res.ok && res.data?.user) {
      setUserFromAuth(res.data.user);
      showToast('Profile updated.', 'success');
    } else {
      showToast(res.error?.message || 'Failed to update profile.', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-navy">My Profile &amp; Security</h1>
        <p className="text-sm text-muted">
          Manage your display name and password. Role and permissions are controlled solely by the Owner.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-[12px] border border-border bg-surface p-6 space-y-4"
      >
        <Input
          label="Display Name"
          required
          minLength={2}
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
        />
        <Input label="Email (read-only)" value={user.email} disabled />
        <Button type="submit" loading={saving}>
          Save Profile
        </Button>
      </form>

      <div className="rounded-[12px] border border-border bg-surface p-6 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-navy">
          <ShieldCheck className="h-4 w-4 text-primary" />
          Assigned Role &amp; Permissions (Read-Only)
        </div>
        <div className="text-sm">
          Role:{' '}
          <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-bold text-primary">
            {user.role}
          </span>
        </div>
        {user.role === 'OWNER' ? (
          <p className="text-xs text-muted">
            You have unrestricted Owner access across the entire platform.
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {(user.permissions ?? []).length > 0 ? (
              (user.permissions ?? []).map((p) => (
                <span
                  key={p}
                  className="rounded bg-slate-100 px-2 py-0.5 text-xs font-mono text-slate-700"
                >
                  {p}
                </span>
              ))
            ) : (
              <span className="text-xs text-muted">No active permissions assigned.</span>
            )}
          </div>
        )}
      </div>

      <ChangePasswordCard />
    </div>
  );
}
