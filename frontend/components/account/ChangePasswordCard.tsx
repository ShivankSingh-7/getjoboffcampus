'use client';

import React, { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { Button, Input } from '@/components/ui/primitives';
import { useToast } from '@/components/providers/ToastProvider';

export function ChangePasswordCard({
  embedded = false,
  onSuccess,
}: {
  embedded?: boolean;
  onSuccess?: () => void;
} = {}) {
  const { showToast } = useToast();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setSaving(true);
    const res = await apiFetch<{ changed: boolean; message: string }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    setSaving(false);

    if (!res.ok) {
      const msg = res.error?.message || 'Could not update password.';
      setError(msg);
      showToast(msg, 'error');
      return;
    }

    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setSuccess('Password updated successfully. Other active sessions have been signed out.');
    showToast('Password updated successfully.', 'success');
    onSuccess?.();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={
        embedded
          ? 'space-y-4 pt-3'
          : 'rounded-[12px] border border-border bg-surface p-6 space-y-4'
      }
    >
      {!embedded && (
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-primary-soft text-primary">
            <KeyRound className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-bold text-navy">Change Password</h2>
            <p className="text-xs text-muted">
              Update the password for your currently signed-in account.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-[8px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-danger">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-[8px] border border-green-200 bg-green-50 px-3.5 py-2.5 text-sm text-success">
          {success}
        </div>
      )}

      <Input
        label="Current Password"
        type="password"
        autoComplete="current-password"
        required
        value={currentPassword}
        onChange={(e) => setCurrentPassword(e.target.value)}
      />
      <Input
        label="New Password"
        type="password"
        autoComplete="new-password"
        required
        minLength={8}
        value={newPassword}
        onChange={(e) => setNewPassword(e.target.value)}
        hint="Minimum 8 characters."
      />
      <Input
        label="Confirm New Password"
        type="password"
        autoComplete="new-password"
        required
        minLength={8}
        value={confirmPassword}
        onChange={(e) => setConfirmPassword(e.target.value)}
      />

      <Button type="submit" size={embedded ? 'sm' : 'md'} loading={saving}>
        Update Password
      </Button>
    </form>
  );
}
