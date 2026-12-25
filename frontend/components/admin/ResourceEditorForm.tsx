'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ExternalLink, Plus, Trash2, Upload } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import type { ResourceCategory, ResourceDetailDTO, ResourceFormat, ResourceLevel } from '@/lib/types';
import { RESOURCE_CATEGORIES } from '@/lib/constants';
import { formatBytes } from '@/lib/format';
import { Button, Input, MultiTagInput, Select, StatusPill, Textarea } from '@/components/ui/primitives';
import { useToast } from '@/components/providers/ToastProvider';

export function ResourceEditorForm({ existing }: { existing?: ResourceDetailDTO }) {
  const router = useRouter();
  const { showToast } = useToast();

  const [resourceId, setResourceId] = useState<string | null>(existing?.id ?? null);
  const [version, setVersion] = useState<number>(existing?.version ?? 1);
  const [editorialState, setEditorialState] = useState(existing?.editorialState ?? 'DRAFT');
  const [slug, setSlug] = useState(existing?.slug ?? '');

  const [title, setTitle] = useState(existing?.title ?? '');
  const [category, setCategory] = useState<ResourceCategory>(existing?.category ?? 'cheat-sheets');
  const [excerpt, setExcerpt] = useState(existing?.excerpt ?? '');
  const [bodyMarkdown, setBodyMarkdown] = useState(existing?.bodyMarkdown ?? '');
  const [tags, setTags] = useState<string[]>(existing?.tags ?? []);
  const [topic, setTopic] = useState(existing?.topic ?? '');
  const [level, setLevel] = useState<ResourceLevel>(existing?.level ?? 'beginner');
  const [format, setFormat] = useState<ResourceFormat>(existing?.format ?? 'ARTICLE');
  const [authorName, setAuthorName] = useState(existing?.authorName ?? 'Editorial Team');
  const [sourceNote, setSourceNote] = useState(existing?.sourceNote ?? '');
  const [licenseNote, setLicenseNote] = useState(existing?.licenseNote ?? '');

  const [pdfAssetId, setPdfAssetId] = useState<string | null>(existing?.pdfAssetId ?? null);
  const [pdfFileName, setPdfFileName] = useState(existing?.pdfFileName ?? '');
  const [pdfBytes, setPdfBytes] = useState<number>(existing?.pdfBytes ?? 0);
  const [thumbnailAssetId, setThumbnailAssetId] = useState<string | null>(existing?.thumbnailAssetId ?? null);
  const [thumbnailUrl, setThumbnailUrl] = useState(existing?.thumbnailUrl ?? '');

  const [externalLinks, setExternalLinks] = useState<Array<{ label: string; url: string; description?: string }>>(
    existing?.externalLinks ?? []
  );
  const [seoTitle, setSeoTitle] = useState(existing?.seo?.title ?? '');
  const [seoDescription, setSeoDescription] = useState(existing?.seo?.description ?? '');

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');

  const uploadFile = async (file: File, kind: 'pdf' | 'thumb') => {
    setUploading(true);
    const fd = new FormData();
    fd.append('file', file);
    fd.append(
      'folder',
      kind === 'thumb'
        ? 'resource-thumbnails'
        : category === 'cheat-sheets'
          ? 'cheat-sheets'
          : category === 'notes'
            ? 'short-notes'
            : 'interview-materials'
    );
    fd.append('visibility', kind === 'thumb' ? 'public' : editorialState === 'PUBLISHED' ? 'public' : 'private');
    const res = await apiFetch<{ id: string; url: string; bytes: number; originalName: string }>(
      '/admin/assets/upload',
      { method: 'POST', body: fd }
    );
    setUploading(false);
    if (!res.ok || !res.data) {
      showToast(res.error?.message || 'Upload failed.', 'error');
      return;
    }
    if (kind === 'pdf') {
      setPdfAssetId(res.data.id);
      setPdfBytes(res.data.bytes);
      setPdfFileName(res.data.originalName || file.name);
      if (format === 'ARTICLE') setFormat('COMBINED');
    } else {
      setThumbnailAssetId(res.data.id);
      setThumbnailUrl(res.data.url);
    }
    showToast(`${kind === 'pdf' ? 'PDF' : 'Thumbnail'} uploaded.`, 'success');
  };

  const buildPayload = () => ({
    title: title.trim(),
    category,
    excerpt: excerpt.trim(),
    bodyMarkdown,
    tags,
    topic: topic.trim() || undefined,
    level,
    format,
    thumbnailAssetId,
    thumbnailUrl,
    pdfAssetId,
    pdfFileName: pdfFileName || undefined,
    pdfBytes: pdfBytes || undefined,
    externalLinks: externalLinks.filter((l) => l.label.trim() && l.url.trim()),
    authorName: authorName.trim() || 'Editorial Team',
    sourceNote: sourceNote.trim() || undefined,
    licenseNote: licenseNote.trim() || undefined,
    seo: { title: seoTitle.trim(), description: seoDescription.trim() },
    version,
  });

  const saveDraft = async (): Promise<ResourceDetailDTO | null> => {
    setErrorBanner('');
    setSaving(true);
    const res = await apiFetch<ResourceDetailDTO>(
      resourceId ? `/admin/resources/${resourceId}` : '/admin/resources',
      { method: resourceId ? 'PUT' : 'POST', body: JSON.stringify(buildPayload()) }
    );
    setSaving(false);
    if (!res.ok || !res.data) {
      setErrorBanner(res.error?.message || 'Could not save resource.');
      return null;
    }
    setResourceId(res.data.id);
    setVersion(res.data.version ?? version + 1);
    setSlug(res.data.slug);
    showToast('Resource draft saved.', 'success');
    if (!existing) router.replace(`/admin/resources/${res.data.id}/edit`);
    return res.data;
  };

  const handlePublish = async () => {
    const saved = await saveDraft();
    if (!saved) return;
    const res = await apiFetch<ResourceDetailDTO>(`/admin/resources/${saved.id}/publish`, {
      method: 'POST',
    });
    if (!res.ok || !res.data) {
      setErrorBanner(res.error?.message || 'Could not publish resource.');
      return;
    }
    setEditorialState('PUBLISHED');
    setVersion(res.data.version ?? version + 1);
    showToast('Resource published!', 'success');
  };

  const handleUnpublish = async () => {
    if (!resourceId) return;
    const res = await apiFetch<ResourceDetailDTO>(`/admin/resources/${resourceId}/unpublish`, {
      method: 'POST',
    });
    if (res.ok && res.data) {
      setEditorialState('WITHDRAWN');
      showToast('Resource unpublished and removed from job suggestions.', 'info');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-extrabold text-navy">
              {existing ? 'Edit Study Resource' : 'Create Study Resource'}
            </h1>
            <StatusPill status={editorialState} />
          </div>
          {slug && (
            <p className="mt-1 font-mono text-xs text-muted">/resources/{slug}</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {editorialState === 'PUBLISHED' && slug && (
            <Link
              href={`/resources/${slug}`}
              target="_blank"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[8px] border border-border bg-surface px-3 text-sm font-semibold text-navy"
            >
              View Live <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          )}
          <Button type="button" variant="secondary" loading={saving} onClick={() => void saveDraft()}>
            Save Draft
          </Button>
          <Button type="button" variant="accent" onClick={() => void handlePublish()}>
            Publish
          </Button>
          {editorialState === 'PUBLISHED' && (
            <Button type="button" variant="danger" onClick={() => void handleUnpublish()}>
              Unpublish
            </Button>
          )}
        </div>
      </div>

      {errorBanner && (
        <div className="rounded-[10px] border border-red-200 bg-red-50 p-4 text-sm text-danger">
          {errorBanner}
        </div>
      )}

      <div className="rounded-[12px] border border-border bg-surface p-5 sm:p-6 space-y-4">
        <Input label="Title *" value={title} onChange={(e) => setTitle(e.target.value)} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Select
            label="Category *"
            value={category}
            onChange={(e) => setCategory(e.target.value as ResourceCategory)}
            options={RESOURCE_CATEGORIES.map((c) => ({ value: c.slug, label: c.label }))}
          />
          <Select
            label="Level"
            value={level}
            onChange={(e) => setLevel(e.target.value as ResourceLevel)}
            options={[
              { value: 'beginner', label: 'Beginner' },
              { value: 'intermediate', label: 'Intermediate' },
              { value: 'advanced', label: 'Advanced' },
            ]}
          />
          <Select
            label="Format"
            value={format}
            onChange={(e) => setFormat(e.target.value as ResourceFormat)}
            options={[
              { value: 'ARTICLE', label: 'Article' },
              { value: 'PDF', label: 'PDF Download' },
              { value: 'COMBINED', label: 'Article + PDF' },
              { value: 'LINK', label: 'Curated External Links' },
            ]}
          />
        </div>
        <Textarea
          label="Short Description / Excerpt *"
          rows={2}
          value={excerpt}
          onChange={(e) => setExcerpt(e.target.value)}
        />
        <MultiTagInput
          label="Skill Tags (powers automatic job-page linking)"
          values={tags}
          onChange={setTags}
          suggestions={['sql', 'dsa', 'java', 'python', 'react', 'typescript', 'javascript', 'system design']}
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="Topic" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. SQL Joins" />
          <Input label="Author Name" value={authorName} onChange={(e) => setAuthorName(e.target.value)} />
        </div>
        <Textarea
          label="Article Body (Markdown with fenced code blocks supported)"
          rows={12}
          value={bodyMarkdown}
          onChange={(e) => setBodyMarkdown(e.target.value)}
          placeholder="## Key Concepts&#10;&#10;```sql&#10;SELECT * FROM jobs;&#10;```"
        />
      </div>

      {/* PDF & Thumbnail uploads */}
      <div className="rounded-[12px] border border-border bg-surface p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-bold text-navy border-b border-border pb-2">
          Attachments (Cloudinary / Secure Storage)
        </h2>
        <div className="flex flex-wrap gap-3">
          <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[8px] border border-teal-300 bg-accent-soft px-4 text-sm font-semibold text-accent hover:bg-teal-100">
            <Upload className="h-4 w-4" />
            {uploading ? 'Uploading...' : pdfAssetId ? 'Replace PDF' : 'Upload PDF (max 10 MB)'}
            <input
              type="file"
              accept="application/pdf"
              className="sr-only"
              disabled={uploading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void uploadFile(file, 'pdf');
              }}
            />
          </label>
          <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[8px] border border-border bg-canvas px-4 text-sm font-medium text-navy hover:bg-slate-100">
            <Upload className="h-4 w-4" />
            Upload Thumbnail
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={uploading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void uploadFile(file, 'thumb');
              }}
            />
          </label>
        </div>

        {pdfAssetId && (
          <div className="flex items-center justify-between rounded-[8px] border border-border bg-canvas px-4 py-2.5 text-sm">
            <span>
              <strong>{pdfFileName || 'attached.pdf'}</strong>{' '}
              {pdfBytes ? `(${formatBytes(pdfBytes)})` : ''}
            </span>
            <button
              type="button"
              onClick={() => {
                setPdfAssetId(null);
                setPdfFileName('');
                setPdfBytes(0);
              }}
              className="text-danger text-xs font-semibold hover:underline cursor-pointer"
            >
              Remove PDF
            </button>
          </div>
        )}
        {thumbnailUrl && (
          <img src={thumbnailUrl} alt="Resource thumbnail" className="h-24 w-40 rounded object-cover border border-border" />
        )}
      </div>

      {/* External curated links */}
      <div className="rounded-[12px] border border-border bg-surface p-5 sm:p-6 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-navy">Curated External Links</h2>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setExternalLinks((prev) => [...prev, { label: '', url: '', description: '' }])}
          >
            <Plus className="h-3.5 w-3.5" /> Add Link
          </Button>
        </div>
        {externalLinks.map((lnk, idx) => (
          <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto] items-end rounded-[8px] bg-canvas p-3">
            <Input
              label="Label"
              value={lnk.label}
              onChange={(e) =>
                setExternalLinks((prev) => prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x)))
              }
            />
            <Input
              label="URL (https://...)"
              value={lnk.url}
              onChange={(e) =>
                setExternalLinks((prev) => prev.map((x, i) => (i === idx ? { ...x, url: e.target.value } : x)))
              }
            />
            <button
              type="button"
              onClick={() => setExternalLinks((prev) => prev.filter((_, i) => i !== idx))}
              className="p-2.5 text-danger hover:bg-red-50 rounded cursor-pointer"
              aria-label="Remove link"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      {/* Attribution & SEO */}
      <div className="rounded-[12px] border border-border bg-surface p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-bold text-navy border-b border-border pb-2">
          Attribution &amp; SEO
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="Source Note" value={sourceNote} onChange={(e) => setSourceNote(e.target.value)} />
          <Input label="License / Rights Note" value={licenseNote} onChange={(e) => setLicenseNote(e.target.value)} />
          <Input label="SEO Title" value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} />
          <Input label="SEO Description" value={seoDescription} onChange={(e) => setSeoDescription(e.target.value)} />
        </div>
      </div>
    </div>
  );
}
