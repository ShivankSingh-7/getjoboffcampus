'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bookmark } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/providers/ToastProvider';

export function SaveButton({
  targetType,
  targetId,
  variant = 'icon',
  className = '',
}: {
  targetType: 'job' | 'resource';
  targetId: string;
  variant?: 'icon' | 'button';
  className?: string;
}) {
  const { user, isSaved, toggleBookmark } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const saved = isSaved(targetType, targetId);

  const handleClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      showToast('Sign in to save jobs and study resources to your account.', 'info');
      router.push('/login');
      return;
    }
    setBusy(true);
    const nowSaved = await toggleBookmark(targetType, targetId);
    setBusy(false);
    showToast(
      nowSaved ? 'Saved to your account.' : 'Removed from saved items.',
      nowSaved ? 'success' : 'info'
    );
  };

  if (variant === 'button') {
    return (
      <button
        type="button"
        onClick={handleClick}
        disabled={busy}
        aria-pressed={saved}
        className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[8px] border px-4 text-sm font-semibold transition-colors cursor-pointer ${
          saved
            ? 'border-primary bg-primary-soft text-primary'
            : 'border-border bg-surface text-navy hover:bg-slate-50'
        } ${className}`}
      >
        <Bookmark className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} aria-hidden="true" />
        <span>{saved ? 'Saved' : 'Save'}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={busy}
      aria-label={saved ? `Remove saved ${targetType}` : `Save ${targetType}`}
      aria-pressed={saved}
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] border transition-colors cursor-pointer ${
        saved
          ? 'border-primary bg-primary-soft text-primary'
          : 'border-border bg-surface text-muted hover:text-navy hover:bg-slate-50'
      } ${className}`}
    >
      <Bookmark className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} aria-hidden="true" />
    </button>
  );
}
