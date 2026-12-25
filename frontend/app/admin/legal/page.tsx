'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ExternalLink, ShieldAlert } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/providers/AuthProvider';
import { isOwner } from '@/lib/permissions';
import { Button, Input, Textarea } from '@/components/ui/primitives';
import { useToast } from '@/components/providers/ToastProvider';
import { formatDateIST } from '@/lib/format';

interface LegalPageItem {
  slug: 'privacy' | 'terms' | 'disclaimer';
  title: string;
  bodyMarkdown: string;
  isDraft: boolean;
  updatedAt: string | null;
}

export default function OwnerLegalPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [pages, setPages] = useState<LegalPageItem[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<'privacy' | 'terms' | 'disclaimer'>('privacy');
  const [title, setTitle] = useState('');
  const [bodyMarkdown, setBodyMarkdown] = useState('');
  const [isDraft, setIsDraft] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadPages = async () => {
    const res = await apiFetch<LegalPageItem[]>('/admin/owner/legal');
    if (res.ok && Array.isArray(res.data)) {
      setPages(res.data);
      const active = res.data.find((p) => p.slug === selectedSlug) ?? res.data[0];
      if (active) {
        setSelectedSlug(active.slug);
        setTitle(active.title);
        setBodyMarkdown(active.bodyMarkdown);
        setIsDraft(active.isDraft);
      }
    }
  };

  useEffect(() => {
    void loadPages();
  }, []);

  if (!isOwner(user)) {
    return (
      <div className="rounded-[12px] border border-red-200 bg-red-50 p-6 text-sm text-danger flex items-center gap-3">
        <ShieldAlert className="h-5 w-5" />
        <span>Owner access required (HTTP 403).</span>
      </div>
    );
  }

  const selectTab = (slug: 'privacy' | 'terms' | 'disclaimer') => {
    const found = pages.find((p) => p.slug === slug);
    if (!found) return;
    setSelectedSlug(slug);
    setTitle(found.title);
    setBodyMarkdown(found.bodyMarkdown);
    setIsDraft(found.isDraft);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await apiFetch(`/admin/owner/legal/${selectedSlug}`, {
      method: 'PUT',
      body: JSON.stringify({ title: title.trim(), bodyMarkdown, isDraft }),
    });
    setSaving(false);
    if (!res.ok) {
      showToast(res.error?.message || 'Could not update legal page.', 'error');
      return;
    }
    showToast(`Saved "/${selectedSlug}" legal page.`, 'success');
    void loadPages();
  };

  const activeMeta = pages.find((p) => p.slug === selectedSlug);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy">Legal Pages</h1>
          <p className="text-sm text-muted">
            Owner-exclusive editor for Privacy Policy, Terms of Use, and Disclaimer.
          </p>
        </div>
        <Link
          href={`/${selectedSlug}`}
          target="_blank"
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[8px] border border-border bg-surface px-3 text-xs font-semibold text-navy"
        >
          View Live <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        {(['privacy', 'terms', 'disclaimer'] as const).map((slug) => (
          <button
            key={slug}
            type="button"
            onClick={() => selectTab(slug)}
            className={`rounded-full border px-4 py-1.5 text-sm font-medium capitalize cursor-pointer ${
              selectedSlug === slug
                ? 'border-primary bg-primary text-white'
                : 'border-border bg-surface text-navy hover:border-primary'
            }`}
          >
            {slug === 'privacy' ? 'Privacy Policy' : slug === 'terms' ? 'Terms of Use' : 'Disclaimer'}
          </button>
        ))}
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-[12px] border border-border bg-surface p-6 space-y-4"
      >
        {activeMeta?.updatedAt && (
          <p className="text-xs text-muted">Last updated: {formatDateIST(activeMeta.updatedAt)}</p>
        )}
        <Input
          label="Page Title *"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <Textarea
          label="Page Content (Markdown — strictly sanitized on server) *"
          rows={16}
          required
          value={bodyMarkdown}
          onChange={(e) => setBodyMarkdown(e.target.value)}
        />
        <label className="flex items-center gap-2 text-sm text-navy cursor-pointer">
          <input
            type="checkbox"
            checked={isDraft}
            onChange={(e) => setIsDraft(e.target.checked)}
            className="h-4 w-4"
          />
          Show &ldquo;Draft for Owner Review&rdquo; banner on public page
        </label>
        <Button type="submit" loading={saving}>
          Save Legal Page
        </Button>
      </form>
    </div>
  );
}
