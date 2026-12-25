'use client';

import React, { useCallback, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CalendarClock, ExternalLink, Eye, Plus, RotateCcw, Trash2, Upload, XCircle } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { uploadAssetWithProgress } from '@/lib/upload';
import { useAuth } from '@/components/providers/AuthProvider';
import { hasAdminPermission } from '@/lib/permissions';
import type { EditorialState, ResourceCategory, ResourceDetailDTO, ResourceFormat, ResourceLevel } from '@/lib/types';
import { RESOURCE_CATEGORIES } from '@/lib/constants';
import { formatBytes, optimizeCloudinaryImageUrl } from '@/lib/format';
import { Button, Input, MultiTagInput, Select, StatusPill, Textarea } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/providers/ToastProvider';

function toLocalDatetimeInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function ResourceEditorForm({ existing }: { existing?: ResourceDetailDTO }) {
  const router = useRouter();
  const { user } = useAuth();
  const { showToast } = useToast();
  const canUnpublish = hasAdminPermission(user, 'resources.manage');

  const [resourceId, setResourceId] = useState<string | null>(existing?.id ?? null);
  const [version, setVersion] = useState<number>(existing?.version ?? 1);
  const [editorialState, setEditorialState] = useState<EditorialState>(existing?.editorialState ?? 'DRAFT');
  const [scheduledAt, setScheduledAt] = useState<string | null>(existing?.scheduledAt ?? null);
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
  const [scheduleInput, setScheduleInput] = useState(() => toLocalDatetimeInput(existing?.scheduledAt));

  // Upload & request states
  const [uploadingKind, setUploadingKind] = useState<'pdf' | 'thumb' | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const [activeAction, setActiveAction] = useState<
    null | 'save' | 'publish' | 'unpublish' | 'schedule' | 'cancel-schedule' | 'restore'
  >(null);
  const [errorBanner, setErrorBanner] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);

  const busy = activeAction !== null || uploadingKind !== null;

  const closePreview = useCallback(() => setPreviewOpen(false), []);

  const syncFromServer = (data: ResourceDetailDTO) => {
    setResourceId(data.id);
    setVersion(data.version ?? version + 1);
    setEditorialState(data.editorialState ?? editorialState);
    setScheduledAt(data.scheduledAt ?? null);
    setScheduleInput(toLocalDatetimeInput(data.scheduledAt));
    setSlug(data.slug);
    setPdfAssetId(data.pdfAssetId ?? null);
    setPdfFileName(data.pdfFileName ?? '');
    setPdfBytes(data.pdfBytes ?? 0);
    setThumbnailAssetId(data.thumbnailAssetId ?? null);
    setThumbnailUrl(data.thumbnailUrl ?? '');
  };

  const uploadFile = async (file: File, kind: 'pdf' | 'thumb') => {
    if (uploadingKind) return;
    setUploadError('');
    setUploadingKind(kind);
    setUploadProgress(0);

    const folder =
      kind === 'thumb'
        ? 'resource-thumbnails'
        : category === 'cheat-sheets'
          ? 'cheat-sheets'
          : category === 'notes'
            ? 'short-notes'
            : 'interview-materials';

    // Always upload PDFs with consistent visibility; backend signs delivery strictly for PUBLISHED resources
    const result = await uploadAssetWithProgress({
      file,
      folder,
      visibility: kind === 'thumb' ? 'public' : 'public',
      onProgress: setUploadProgress,
    });

    setUploadingKind(null);
    if (!result.ok) {
      // Never attach broken file metadata on failed upload
      setUploadError(result.error);
      showToast(result.error, 'error');
      return;
    }

    setUploadProgress(0);
    if (kind === 'pdf') {
      setPdfAssetId(result.data.id);
      setPdfBytes(result.data.bytes);
      setPdfFileName(result.data.originalName || file.name);
      if (format === 'ARTICLE') setFormat('COMBINED');
    } else {
      setThumbnailAssetId(result.data.id);
      setThumbnailUrl(result.data.url);
    }
    showToast(`${kind === 'pdf' ? 'PDF' : 'Thumbnail'} uploaded successfully.`, 'success');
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

  const saveChangesInternal = async (
    actionTag: 'save' | 'publish' | 'schedule'
  ): Promise<ResourceDetailDTO | null> => {
    setErrorBanner('');
    if (!title.trim()) {
      setErrorBanner('Title is required before saving.');
      return null;
    }
    setActiveAction(actionTag);
    const res = await apiFetch<ResourceDetailDTO>(
      resourceId ? `/admin/resources/${resourceId}` : '/admin/resources',
      { method: resourceId ? 'PUT' : 'POST', body: JSON.stringify(buildPayload()) }
    );
    if (!res.ok || !res.data) {
      setActiveAction(null);
      const msg = res.error?.message || 'Could not save resource.';
      setErrorBanner(msg);
      showToast(msg, 'error');
      return null;
    }
    syncFromServer(res.data);
    if (!existing && actionTag === 'save') {
      router.replace(`/admin/resources/${res.data.id}/edit`);
    }
    return res.data;
  };

  const handleSave = async () => {
    if (busy) return;
    const saved = await saveChangesInternal('save');
    setActiveAction(null);
    if (saved) {
      showToast(
        editorialState === 'PUBLISHED' ? 'Changes saved.' : 'Resource draft saved.',
        'success'
      );
    }
  };

  const handlePublish = async () => {
    if (busy) return;
    const saved = await saveChangesInternal('publish');
    if (!saved) return;
    const res = await apiFetch<ResourceDetailDTO>(`/admin/resources/${saved.id}/publish`, {
      method: 'POST',
    });
    setActiveAction(null);
    if (!res.ok || !res.data) {
      const pubDetails = (res.error?.details as { publish?: string[] })?.publish ?? [];
      const msg = pubDetails.length > 0 ? pubDetails.join(' ') : res.error?.message || 'Could not publish resource.';
      setErrorBanner(msg);
      showToast(msg, 'error');
      return;
    }
    syncFromServer(res.data);
    showToast('Study resource published!', 'success');
    if (!existing) {
      router.replace(`/admin/resources/${res.data.id}/edit`);
    }
  };

  const handleUnpublish = async () => {
    if (busy || !resourceId) return;
    if (!window.confirm('Unpublish this resource? It will be removed from public listings and job suggestions.')) {
      return;
    }
    setActiveAction('unpublish');
    const res = await apiFetch<ResourceDetailDTO>(`/admin/resources/${resourceId}/unpublish`, {
      method: 'POST',
    });
    setActiveAction(null);
    if (!res.ok || !res.data) {
      const msg = res.error?.message || 'Failed to unpublish resource.';
      setErrorBanner(msg);
      showToast(msg, 'error');
      return;
    }
    syncFromServer(res.data);
    showToast('Resource unpublished and removed from job suggestions.', 'info');
  };

  const handleSchedule = async () => {
    if (busy) return;
    if (!scheduleInput) {
      setErrorBanner('Choose a future date and time to schedule publication.');
      return;
    }
    const scheduledDate = new Date(scheduleInput);
    if (Number.isNaN(scheduledDate.getTime()) || scheduledDate.getTime() <= Date.now()) {
      setErrorBanner('Schedule date/time must be in the future.');
      return;
    }
    const saved = await saveChangesInternal('schedule');
    if (!saved) return;
    const res = await apiFetch<ResourceDetailDTO>(`/admin/resources/${saved.id}/schedule`, {
      method: 'POST',
      body: JSON.stringify({ scheduledAt: scheduledDate.toISOString() }),
    });
    setActiveAction(null);
    if (!res.ok || !res.data) {
      const msg = res.error?.message || 'Could not schedule resource.';
      setErrorBanner(msg);
      showToast(msg, 'error');
      return;
    }
    syncFromServer(res.data);
    showToast(
      editorialState === 'SCHEDULED' ? 'Schedule updated.' : 'Resource scheduled for publication.',
      'success'
    );
    if (!existing) {
      router.replace(`/admin/resources/${res.data.id}/edit`);
    }
  };

  const handleCancelSchedule = async () => {
    if (busy || !resourceId) return;
    if (!window.confirm('Cancel scheduled publication and revert to Draft?')) return;
    setActiveAction('cancel-schedule');
    const res = await apiFetch<ResourceDetailDTO>(`/admin/resources/${resourceId}/cancel-schedule`, {
      method: 'POST',
    });
    setActiveAction(null);
    if (!res.ok || !res.data) {
      showToast(res.error?.message || 'Could not cancel schedule.', 'error');
      return;
    }
    syncFromServer(res.data);
    showToast('Schedule cancelled. Reverted to Draft.', 'info');
  };

  const handleRestore = async () => {
    if (busy || !resourceId) return;
    setActiveAction('restore');
    const res = await apiFetch<ResourceDetailDTO>(`/admin/resources/${resourceId}/restore`, {
      method: 'POST',
      body: JSON.stringify({ publish: false }),
    });
    setActiveAction(null);
    if (!res.ok || !res.data) {
      showToast(res.error?.message || 'Could not restore resource.', 'error');
      return;
    }
    syncFromServer(res.data);
    showToast('Resource restored to Draft.', 'success');
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-extrabold text-navy">
              {existing ? 'Edit Study Resource' : 'Create Study Resource'}
            </h1>
            <StatusPill status={editorialState} />
          </div>
          {slug && (
            <p className="mt-1 font-mono text-xs text-muted">/resources/{slug}</p>
          )}
          {editorialState === 'SCHEDULED' && scheduledAt && (
            <p className="mt-1 text-xs font-medium text-primary inline-flex items-center gap-1">
              <CalendarClock className="h-3.5 w-3.5" />
              Scheduled for {new Date(scheduledAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
            </p>
          )}
        </div>

        {/* Context-aware action buttons driven by actual backend editorialState */}
        <div className="flex flex-wrap gap-2">
          {editorialState === 'DRAFT' && (
            <>
              <Button type="button" variant="outline" disabled={busy} onClick={() => setPreviewOpen(true)}>
                <Eye className="h-4 w-4" /> Preview
              </Button>
              <Button
                type="button"
                variant="secondary"
                loading={activeAction === 'save'}
                disabled={busy}
                onClick={() => void handleSave()}
              >
                Save Draft
              </Button>
              <Button
                type="button"
                variant="accent"
                loading={activeAction === 'publish'}
                disabled={busy}
                onClick={() => void handlePublish()}
              >
                Publish
              </Button>
            </>
          )}

          {editorialState === 'PUBLISHED' && (
            <>
              {slug && (
                <Link
                  href={`/resources/${slug}`}
                  target="_blank"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-navy hover:bg-slate-50"
                >
                  View Live Post <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              )}
              <Button
                type="button"
                variant="accent"
                loading={activeAction === 'save'}
                disabled={busy}
                onClick={() => void handleSave()}
              >
                Save Changes
              </Button>
              {canUnpublish && (
                <Button
                  type="button"
                  variant="danger"
                  loading={activeAction === 'unpublish'}
                  disabled={busy}
                  onClick={() => void handleUnpublish()}
                >
                  Unpublish
                </Button>
              )}
            </>
          )}

          {editorialState === 'SCHEDULED' && (
            <>
              <Button type="button" variant="outline" disabled={busy} onClick={() => setPreviewOpen(true)}>
                <Eye className="h-4 w-4" /> Preview
              </Button>
              <Button
                type="button"
                variant="primary"
                loading={activeAction === 'schedule'}
                disabled={busy || !scheduleInput}
                onClick={() => void handleSchedule()}
              >
                Update Schedule
              </Button>
              <Button
                type="button"
                variant="danger"
                loading={activeAction === 'cancel-schedule'}
                disabled={busy}
                onClick={() => void handleCancelSchedule()}
              >
                <XCircle className="h-4 w-4" /> Cancel Schedule
              </Button>
            </>
          )}

          {editorialState === 'WITHDRAWN' && (
            <>
              <Button type="button" variant="outline" disabled={busy} onClick={() => setPreviewOpen(true)}>
                <Eye className="h-4 w-4" /> Preview
              </Button>
              <Button
                type="button"
                variant="secondary"
                loading={activeAction === 'restore'}
                disabled={busy}
                onClick={() => void handleRestore()}
              >
                <RotateCcw className="h-4 w-4" /> Restore to Draft
              </Button>
              <Button
                type="button"
                variant="accent"
                loading={activeAction === 'publish'}
                disabled={busy}
                onClick={() => void handlePublish()}
              >
                Publish
              </Button>
            </>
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

      {/* PDF & Thumbnail uploads with direct-to-Cloudinary progress */}
      <div className="rounded-[12px] border border-border bg-surface p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-bold text-navy border-b border-border pb-2">
          Attachments (Cloudinary Direct Upload — PDF max 10 MB, Image max 5 MB)
        </h2>

        {uploadError && (
          <div className="rounded-[8px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-danger">
            {uploadError}
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <label
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-[8px] border border-teal-300 bg-accent-soft px-4 text-sm font-semibold text-accent ${
              busy ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:bg-teal-100'
            }`}
          >
            <Upload className="h-4 w-4" />
            {uploadingKind === 'pdf'
              ? `Uploading PDF ${uploadProgress}%...`
              : pdfAssetId
                ? 'Replace PDF'
                : 'Upload PDF (max 10 MB)'}
            <input
              type="file"
              accept="application/pdf,.pdf"
              className="sr-only"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void uploadFile(file, 'pdf');
                e.target.value = '';
              }}
            />
          </label>
          <label
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-[8px] border border-border bg-canvas px-4 text-sm font-medium text-navy ${
              busy ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:bg-slate-100'
            }`}
          >
            <Upload className="h-4 w-4" />
            {uploadingKind === 'thumb'
              ? `Uploading Thumbnail ${uploadProgress}%...`
              : 'Upload Thumbnail'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void uploadFile(file, 'thumb');
                e.target.value = '';
              }}
            />
          </label>
        </div>

        {uploadingKind && (
          <div className="space-y-1">
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full bg-accent transition-all duration-150"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
            <p className="text-xs text-muted">
              Uploading {uploadingKind === 'pdf' ? 'PDF' : 'thumbnail'}… {uploadProgress}% (do not close this page)
            </p>
          </div>
        )}

        {pdfAssetId && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-teal-200 bg-accent-soft/40 px-4 py-2.5 text-sm">
            <span>
              <strong>{pdfFileName || 'attached.pdf'}</strong>{' '}
              {pdfBytes ? `(${formatBytes(pdfBytes)})` : ''}
            </span>
            <div className="flex items-center gap-3">
              {editorialState === 'PUBLISHED' && slug && (
                <a
                  href={`/api/v1/resources/${encodeURIComponent(slug)}/download`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-accent hover:underline"
                >
                  Test Download
                </a>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setPdfAssetId(null);
                  setPdfFileName('');
                  setPdfBytes(0);
                }}
                className="text-danger text-xs font-semibold hover:underline cursor-pointer disabled:opacity-50"
              >
                Remove PDF
              </button>
            </div>
          </div>
        )}
        {thumbnailUrl && (
          <img
            src={optimizeCloudinaryImageUrl(thumbnailUrl, 320)}
            alt="Resource thumbnail"
            loading="lazy"
            className="h-24 w-40 rounded object-cover border border-border"
          />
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

      {/* Scheduling, Attribution & SEO */}
      <div className="rounded-[12px] border border-border bg-surface p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-bold text-navy border-b border-border pb-2">
          Scheduling, Attribution &amp; SEO
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="Source Note" value={sourceNote} onChange={(e) => setSourceNote(e.target.value)} />
          <Input label="License / Rights Note" value={licenseNote} onChange={(e) => setLicenseNote(e.target.value)} />
          <Input label="SEO Title" value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} />
          <Input label="SEO Description" value={seoDescription} onChange={(e) => setSeoDescription(e.target.value)} />
        </div>
        {(editorialState === 'DRAFT' || editorialState === 'SCHEDULED') && (
          <div className="border-t border-border pt-4 flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[220px]">
              <Input
                label="Schedule Publication (IST)"
                type="datetime-local"
                value={scheduleInput}
                onChange={(e) => setScheduleInput(e.target.value)}
              />
            </div>
            <Button
              type="button"
              variant="outline"
              disabled={busy || !scheduleInput}
              loading={activeAction === 'schedule'}
              onClick={() => void handleSchedule()}
            >
              {editorialState === 'SCHEDULED' ? 'Update Schedule' : 'Schedule'}
            </Button>
          </div>
        )}
      </div>

      {/* Private Draft Preview Modal */}
      <Modal
        open={previewOpen}
        onClose={closePreview}
        title="Resource Preview (Private, noindex)"
        maxWidthClass="max-w-2xl"
        closeOnBackdrop
      >
        <div className="space-y-3 text-sm">
          <div className="text-xs font-semibold uppercase text-accent">{category} · {level}</div>
          <h3 className="text-2xl font-extrabold text-navy">{title || 'Untitled Resource'}</h3>
          <p className="text-muted">{excerpt || 'No excerpt entered yet.'}</p>
          {pdfAssetId && (
            <div className="rounded-[8px] border border-teal-200 bg-accent-soft px-3 py-2 text-xs text-accent">
              PDF attached: <strong>{pdfFileName}</strong> ({formatBytes(pdfBytes)})
            </div>
          )}
          <div className="whitespace-pre-wrap rounded-[8px] bg-canvas p-3 font-mono text-xs text-text max-h-64 overflow-y-auto">
            {bodyMarkdown || 'No article content yet.'}
          </div>
        </div>
      </Modal>
    </div>
  );
}
