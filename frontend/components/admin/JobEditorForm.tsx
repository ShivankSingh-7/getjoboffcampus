'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  ExternalLink,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import type {
  CompanyDTO,
  DeadlineMode,
  JobDetailDTO,
  JobLocation,
  JobMediaItem,
  ResourceCardDTO,
} from '@/lib/types';
import {
  CANDIDATE_SEGMENTS,
  COMMON_BATCHES,
  COMMON_BRANCHES,
  COMMON_QUALIFICATIONS,
  EMPLOYMENT_TYPES,
  JOB_CATEGORIES,
  WORK_MODES,
} from '@/lib/constants';
import { Button, Input, MultiTagInput, Select, StatusPill, Textarea } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/providers/ToastProvider';

interface DuplicateMatch {
  id: string;
  slug: string;
  title: string;
  reason: string;
}

export function JobEditorForm({ existingJob }: { existingJob?: JobDetailDTO }) {
  const router = useRouter();
  const { showToast } = useToast();

  const [jobId, setJobId] = useState<string | null>(existingJob?.id ?? null);
  const [version, setVersion] = useState<number>(existingJob?.version ?? 1);
  const [editorialState, setEditorialState] = useState(existingJob?.editorialState ?? 'DRAFT');
  const [slug, setSlug] = useState(existingJob?.slug ?? '');
  const [slugLocked, setSlugLocked] = useState(Boolean(existingJob?.slugLocked));

  // Companies
  const [companies, setCompanies] = useState<CompanyDTO[]>([]);
  const [companyId, setCompanyId] = useState(existingJob?.company?.id ?? '');
  const [companyModalOpen, setCompanyModalOpen] = useState(false);
  const [newCompName, setNewCompName] = useState('');
  const [newCompWebsite, setNewCompWebsite] = useState('');
  const [newCompSummary, setNewCompSummary] = useState('');

  // A. Basic
  const [title, setTitle] = useState(existingJob?.title ?? '');
  const [category, setCategory] = useState(existingJob?.category ?? 'software');
  const [employmentType, setEmploymentType] = useState(existingJob?.employmentType ?? 'full-time');
  const [candidateSegment, setCandidateSegment] = useState(existingJob?.candidateSegment ?? 'fresher');
  const [workMode, setWorkMode] = useState(existingJob?.workMode ?? 'on-site');
  const [locations, setLocations] = useState<JobLocation[]>(existingJob?.locations ?? []);
  const [locInput, setLocInput] = useState('');
  const [compDisclosed, setCompDisclosed] = useState(Boolean(existingJob?.compensation?.disclosed));
  const [compMin, setCompMin] = useState(existingJob?.compensation?.min?.toString() ?? '');
  const [compMax, setCompMax] = useState(existingJob?.compensation?.max?.toString() ?? '');
  const [compFreq, setCompFreq] = useState<'YEARLY' | 'MONTHLY'>(
    existingJob?.compensation?.frequency ?? 'YEARLY'
  );
  const [compText, setCompText] = useState(existingJob?.compensation?.displayText ?? '');

  // B. Eligibility
  const [qualifications, setQualifications] = useState<string[]>(existingJob?.qualifications ?? []);
  const [branches, setBranches] = useState<string[]>(existingJob?.branches ?? []);
  const [batchYears, setBatchYears] = useState<number[]>(existingJob?.batchYears ?? []);
  const [expDisclosed, setExpDisclosed] = useState(Boolean(existingJob?.experience?.disclosed));
  const [expMin, setExpMin] = useState(existingJob?.experience?.minYears?.toString() ?? '0');
  const [expMax, setExpMax] = useState(existingJob?.experience?.maxYears?.toString() ?? '');
  const [skills, setSkills] = useState<string[]>(existingJob?.skills ?? []);
  const [otherCriteria, setOtherCriteria] = useState(existingJob?.otherCriteria ?? '');

  // C. Description (Markdown or structured text, sanitized on backend)
  const [aboutCompany, setAboutCompany] = useState(existingJob?.sections?.aboutCompany ?? '');
  const [overview, setOverview] = useState(existingJob?.sections?.overview ?? '');
  const [responsibilities, setResponsibilities] = useState(
    existingJob?.sections?.responsibilities ?? ''
  );
  const [requiredQualifications, setRequiredQualifications] = useState(
    existingJob?.sections?.requiredQualifications ?? ''
  );
  const [preferredQualifications, setPreferredQualifications] = useState(
    existingJob?.sections?.preferredQualifications ?? ''
  );
  const [selectionProcess, setSelectionProcess] = useState(
    existingJob?.sections?.selectionProcess ?? ''
  );
  const [additionalDetails, setAdditionalDetails] = useState(
    existingJob?.sections?.additionalDetails ?? ''
  );

  // D. Application & Verification
  const [applyUrl, setApplyUrl] = useState(existingJob?.applyUrl ?? '');
  const [sourceUrl, setSourceUrl] = useState(existingJob?.sourceUrl ?? '');
  const [externalRef, setExternalRef] = useState(existingJob?.externalRef ?? '');
  const [deadlineMode, setDeadlineMode] = useState<DeadlineMode>(
    existingJob?.deadlineMode ?? 'NOT_DISCLOSED'
  );
  const [deadlineInput, setDeadlineInput] = useState(
    existingJob?.deadlineAt ? existingJob.deadlineAt.slice(0, 10) : ''
  );
  const [editorConfirmed, setEditorConfirmed] = useState(Boolean(existingJob?.editorConfirmed));
  const [duplicateOverride, setDuplicateOverride] = useState(Boolean(existingJob?.duplicateOverride));
  const [duplicates, setDuplicates] = useState<DuplicateMatch[]>([]);

  // E. Media
  const [featuredImage, setFeaturedImage] = useState<JobMediaItem | null>(
    existingJob?.featuredImage ?? null
  );
  const [galleryImages, setGalleryImages] = useState<JobMediaItem[]>(
    existingJob?.galleryImages ?? []
  );
  const [uploadingMedia, setUploadingMedia] = useState(false);

  // F. Resource integration
  const [pinnedResourceIds, setPinnedResourceIds] = useState<string[]>(
    existingJob?.pinnedResourceIds ?? []
  );
  const [excludedResourceIds, setExcludedResourceIds] = useState<string[]>(
    existingJob?.excludedResourceIds ?? []
  );
  const [suggestedResources, setSuggestedResources] = useState<ResourceCardDTO[]>([]);
  const [allPublishedResources, setAllPublishedResources] = useState<ResourceCardDTO[]>([]);

  // G. Publishing & SEO
  const [seoTitle, setSeoTitle] = useState(existingJob?.seo?.title ?? '');
  const [seoDescription, setSeoDescription] = useState(existingJob?.seo?.description ?? '');
  const [suggestedSlug, setSuggestedSlug] = useState(existingJob?.slug ?? '');
  const [isFeatured, setIsFeatured] = useState(Boolean(existingJob?.isFeatured));
  const [scheduleInput, setScheduleInput] = useState('');

  // UI state
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');
  const [publishErrors, setPublishErrors] = useState<string[]>([]);
  const [publishedShareUrl, setPublishedShareUrl] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    void apiFetch<CompanyDTO[]>('/admin/companies?limit=100').then((res) => {
      if (res.ok && Array.isArray(res.data)) setCompanies(res.data);
    });
    void apiFetch<ResourceCardDTO[]>('/admin/resources?state=PUBLISHED&limit=100').then((res) => {
      if (res.ok && Array.isArray(res.data)) setAllPublishedResources(res.data);
    });
  }, []);

  const refreshSuggestions = useCallback(async () => {
    const res = await apiFetch<ResourceCardDTO[]>('/admin/jobs/suggest-resources', {
      method: 'POST',
      body: JSON.stringify({
        skills,
        category,
        pinnedResourceIds,
        excludedResourceIds,
      }),
    });
    if (res.ok && Array.isArray(res.data)) setSuggestedResources(res.data);
  }, [skills, category, pinnedResourceIds, excludedResourceIds]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshSuggestions();
    }, 300);
    return () => window.clearTimeout(timer);
  }, [refreshSuggestions]);

  const checkDuplicates = async () => {
    if (!companyId || !title.trim()) return;
    const res = await apiFetch<{ duplicates: DuplicateMatch[] }>('/admin/jobs/check-duplicates', {
      method: 'POST',
      body: JSON.stringify({
        companyId,
        title,
        externalRef: externalRef || undefined,
        applyUrl: applyUrl || undefined,
        excludeJobId: jobId || undefined,
      }),
    });
    if (res.ok && res.data?.duplicates) {
      setDuplicates(res.data.duplicates);
    }
  };

  const handleCreateCompany = async () => {
    if (!newCompName.trim()) return;
    const res = await apiFetch<CompanyDTO>('/admin/companies', {
      method: 'POST',
      body: JSON.stringify({
        name: newCompName.trim(),
        website: newCompWebsite.trim(),
        summary: newCompSummary.trim(),
      }),
    });
    if (!res.ok || !res.data) {
      showToast(res.error?.message || 'Failed to add company.', 'error');
      return;
    }
    setCompanies((prev) => [...prev, res.data!].sort((a, b) => a.name.localeCompare(b.name)));
    setCompanyId(res.data.id);
    if (!aboutCompany && res.data.summary) setAboutCompany(res.data.summary);
    setNewCompName('');
    setNewCompWebsite('');
    setNewCompSummary('');
    setCompanyModalOpen(false);
    showToast(`Added "${res.data.name}" and selected it.`, 'success');
  };

  const addLocation = () => {
    const cleaned = locInput.trim();
    if (!cleaned) return;
    const parts = cleaned.split(',').map((p) => p.trim());
    setLocations((prev) => [
      ...prev,
      {
        city: parts[0],
        state: parts[1] || undefined,
        country: 'India',
        label: cleaned,
      },
    ]);
    setLocInput('');
  };

  const handleMediaUpload = async (file: File, target: 'featured' | 'gallery') => {
    setUploadingMedia(true);
    const fd = new FormData();
    fd.append('file', file);
    fd.append('folder', 'job-images');
    fd.append('visibility', 'public');
    const res = await apiFetch<{ id: string; url: string }>('/admin/assets/upload', {
      method: 'POST',
      body: fd,
    });
    setUploadingMedia(false);
    if (!res.ok || !res.data) {
      showToast(res.error?.message || 'Image upload failed.', 'error');
      return;
    }
    const item: JobMediaItem = {
      assetId: res.data.id,
      url: res.data.url,
      altText: `${title || 'Job'} recruitment image`,
      caption: '',
      order: galleryImages.length,
    };
    if (target === 'featured') {
      setFeaturedImage(item);
    } else {
      setGalleryImages((prev) => [...prev, item].slice(0, 5));
    }
    showToast('Image uploaded.', 'success');
  };

  const buildPayload = () => ({
    companyId: companyId || undefined,
    title: title.trim(),
    category,
    employmentType,
    candidateSegment,
    locations,
    workMode,
    compensation: {
      disclosed: compDisclosed,
      min: compDisclosed && compMin ? Number(compMin) : null,
      max: compDisclosed && compMax ? Number(compMax) : null,
      currency: 'INR',
      frequency: compFreq,
      displayText: compDisclosed ? compText.trim() : undefined,
    },
    qualifications,
    branches,
    batchYears,
    experience: {
      disclosed: expDisclosed,
      minYears: expDisclosed && expMin !== '' ? Number(expMin) : null,
      maxYears: expDisclosed && expMax !== '' ? Number(expMax) : null,
    },
    skills,
    otherCriteria: otherCriteria.trim() || undefined,
    sections: {
      aboutCompany,
      overview,
      responsibilities,
      requiredQualifications,
      preferredQualifications,
      selectionProcess,
      additionalDetails,
    },
    applyUrl: applyUrl.trim(),
    sourceUrl: sourceUrl.trim(),
    externalRef: externalRef.trim() || undefined,
    deadlineMode,
    deadlineInput: deadlineMode === 'SPECIFIC_DATE' ? deadlineInput : null,
    editorConfirmed,
    duplicateOverride,
    featuredImage,
    galleryImages: galleryImages.map((g, idx) => ({ ...g, order: idx })),
    pinnedResourceIds,
    excludedResourceIds,
    isFeatured,
    suggestedSlug: !slugLocked ? suggestedSlug.trim() : undefined,
    seo: { title: seoTitle.trim(), description: seoDescription.trim() },
    version,
  });

  const saveDraft = async (): Promise<JobDetailDTO | null> => {
    setErrorBanner('');
    setPublishErrors([]);
    if (!companyId) {
      setErrorBanner('Please select or create a company before saving.');
      return null;
    }
    setSaving(true);
    const res = await apiFetch<JobDetailDTO>(jobId ? `/admin/jobs/${jobId}` : '/admin/jobs', {
      method: jobId ? 'PUT' : 'POST',
      body: JSON.stringify(buildPayload()),
    });
    setSaving(false);

    if (!res.ok || !res.data) {
      setErrorBanner(res.error?.message || 'Could not save job draft.');
      return null;
    }
    setJobId(res.data.id);
    setVersion(res.data.version ?? version + 1);
    setSlug(res.data.slug);
    setSlugLocked(Boolean(res.data.slugLocked));
    setEditorialState(res.data.editorialState ?? editorialState);
    showToast('Draft saved successfully.', 'success');
    if (!existingJob) {
      router.replace(`/admin/jobs/${res.data.id}/edit`);
    }
    return res.data;
  };

  const handlePublish = async () => {
    const saved = await saveDraft();
    if (!saved) return;

    setPublishing(true);
    const res = await apiFetch<{ job: JobDetailDTO; shareUrl: string }>(
      `/admin/jobs/${saved.id}/publish`,
      {
        method: 'POST',
        body: JSON.stringify({ editorConfirmed, duplicateOverride }),
      }
    );
    setPublishing(false);

    if (!res.ok || !res.data) {
      if (res.error?.code === 'DUPLICATE_DETECTED') {
        const dups = (res.error.details as { duplicates?: DuplicateMatch[] })?.duplicates ?? [];
        setDuplicates(dups);
      }
      const pubErrs = (res.error?.details as { publish?: string[] })?.publish ?? [];
      setPublishErrors(pubErrs);
      setErrorBanner(res.error?.message || 'Could not publish job.');
      return;
    }

    setEditorialState('PUBLISHED');
    setSlug(res.data.job.slug);
    setSlugLocked(true);
    setVersion(res.data.job.version ?? version + 1);
    setPublishedShareUrl(`${window.location.origin}/jobs/${res.data.job.slug}`);
    showToast('Job published!', 'success');
  };

  const handleLifecycleAction = async (action: 'expire' | 'archive' | 'reopen' | 'withdraw') => {
    if (!jobId) return;
    let path = `/admin/jobs/${jobId}/${action}`;
    let body: Record<string, unknown> = {};
    if (action === 'archive') {
      path = `/admin/jobs/${jobId}/expire`;
      body = { archive: true };
    } else if (action === 'reopen') {
      body = { deadlineMode, deadlineInput: deadlineMode === 'SPECIFIC_DATE' ? deadlineInput : undefined };
    }
    const res = await apiFetch<JobDetailDTO>(path, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    if (res.ok && res.data) {
      setEditorialState(res.data.editorialState ?? editorialState);
      setVersion(res.data.version ?? version + 1);
      showToast(`Job updated (${action}).`, 'success');
    } else {
      showToast(res.error?.message || 'Action failed.', 'error');
    }
  };

  const handleSchedule = async () => {
    const saved = await saveDraft();
    if (!saved || !scheduleInput) return;
    const res = await apiFetch<JobDetailDTO>(`/admin/jobs/${saved.id}/schedule`, {
      method: 'POST',
      body: JSON.stringify({ scheduledAt: new Date(scheduleInput).toISOString() }),
    });
    if (res.ok && res.data) {
      setEditorialState('SCHEDULED');
      showToast('Job scheduled for publication.', 'success');
    } else {
      showToast(res.error?.message || 'Could not schedule job.', 'error');
    }
  };

  const copyShareUrl = async () => {
    const url = publishedShareUrl || `${window.location.origin}/jobs/${slug}`;
    await navigator.clipboard.writeText(url);
    showToast('Permanent job link copied!', 'success');
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-extrabold text-navy">
              {existingJob ? 'Edit Job Posting' : 'Create New Job'}
            </h1>
            <StatusPill status={editorialState} />
          </div>
          {slug && (
            <p className="mt-1 font-mono text-xs text-muted">
              Permanent path: /jobs/{slug} {slugLocked ? '(immutable)' : '(editable until publish)'}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => setPreviewOpen(true)}>
            Preview
          </Button>
          <Button type="button" variant="secondary" loading={saving} onClick={() => void saveDraft()}>
            Save Draft
          </Button>
          <Button type="button" loading={publishing} onClick={() => void handlePublish()}>
            {editorialState === 'PUBLISHED' ? 'Update & Publish' : 'Publish Job'}
          </Button>
        </div>
      </div>

      {/* Published share bar */}
      {(publishedShareUrl || editorialState === 'PUBLISHED') && slug && (
        <div className="flex flex-col gap-3 rounded-[12px] border border-green-200 bg-green-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-bold text-success flex items-center gap-1.5">
              <Check className="h-4 w-4" /> Live permanent share URL ready
            </p>
            <p className="mt-0.5 truncate font-mono text-xs text-navy">
              {publishedShareUrl || `/jobs/${slug}`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => void copyShareUrl()}>
              <Copy className="h-3.5 w-3.5" /> Copy Link
            </Button>
            <Link
              href={`/jobs/${slug}`}
              target="_blank"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[8px] bg-primary px-3 text-xs font-semibold text-white"
            >
              View Post <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}

      {errorBanner && (
        <div className="rounded-[10px] border border-red-200 bg-red-50 p-4 text-sm text-danger">
          <p className="font-semibold">{errorBanner}</p>
          {publishErrors.length > 0 && (
            <ul className="mt-2 list-disc pl-5 space-y-1 text-xs">
              {publishErrors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Duplicate warning */}
      {duplicates.length > 0 && (
        <div className="rounded-[10px] border border-amber-200 bg-amber-50 p-4 text-sm text-warning">
          <p className="font-bold flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4" /> Possible duplicate job detected
          </p>
          <ul className="mt-2 space-y-1 text-xs text-amber-900">
            {duplicates.map((d) => (
              <li key={d.id}>
                <strong>{d.title}</strong> ({d.reason}) — <code>/jobs/{d.slug}</code>
              </li>
            ))}
          </ul>
          <label className="mt-3 flex items-center gap-2 text-xs font-semibold text-navy cursor-pointer">
            <input
              type="checkbox"
              checked={duplicateOverride}
              onChange={(e) => setDuplicateOverride(e.target.checked)}
              className="h-4 w-4"
            />
            I confirm this is a distinct legitimate opening — allow publishing.
          </label>
        </div>
      )}

      {/* Section A: Basic Job Information */}
      <section className="rounded-[12px] border border-border bg-surface p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-bold text-navy border-b border-border pb-2">
          A. Basic Job Information
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <Select
            label="Company *"
            value={companyId}
            onChange={(e) => {
              const id = e.target.value;
              setCompanyId(id);
              const found = companies.find((c) => c.id === id);
              if (found && !aboutCompany && found.summary) setAboutCompany(found.summary);
            }}
            placeholder="Select existing company..."
            options={companies.map((c) => ({ value: c.id, label: c.name }))}
          />
          <Button type="button" variant="outline" onClick={() => setCompanyModalOpen(true)}>
            <Plus className="h-4 w-4" /> Add Company
          </Button>
        </div>

        <Input
          label="Job Title *"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => void checkDuplicates()}
          placeholder="e.g. Software Development Engineer I"
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Select
            label="Category *"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            options={JOB_CATEGORIES.map((c) => ({ value: c.value, label: c.label }))}
          />
          <Select
            label="Employment Type *"
            value={employmentType}
            onChange={(e) => setEmploymentType(e.target.value as JobDetailDTO['employmentType'])}
            options={EMPLOYMENT_TYPES.map((t) => ({ value: t.value, label: t.label }))}
          />
          <Select
            label="Candidate Segment"
            value={candidateSegment}
            onChange={(e) => setCandidateSegment(e.target.value as JobDetailDTO['candidateSegment'])}
            options={CANDIDATE_SEGMENTS.map((s) => ({ value: s.value, label: s.label }))}
          />
          <Select
            label="Work Mode"
            value={workMode}
            onChange={(e) => setWorkMode(e.target.value as JobDetailDTO['workMode'])}
            options={WORK_MODES.map((w) => ({ value: w.value, label: w.label }))}
          />
        </div>

        {/* Locations */}
        <div>
          <label className="mb-1.5 block text-sm font-medium text-navy">
            Location(s) * <span className="text-xs font-normal text-muted">(or select Remote)</span>
          </label>
          <div className="flex gap-2">
            <Input
              value={locInput}
              onChange={(e) => setLocInput(e.target.value)}
              placeholder="e.g. Bengaluru, Karnataka"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addLocation();
                }
              }}
            />
            <Button type="button" variant="outline" onClick={addLocation}>
              Add
            </Button>
          </div>
          {locations.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {locations.map((loc, idx) => (
                <span
                  key={`${loc.label}-${idx}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-navy"
                >
                  {loc.label}
                  <button
                    type="button"
                    onClick={() => setLocations((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-muted hover:text-danger cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Salary / Stipend */}
        <div className="rounded-[10px] border border-border bg-canvas p-4 space-y-3">
          <label className="flex items-center gap-2 text-sm font-semibold text-navy cursor-pointer">
            <input
              type="checkbox"
              checked={compDisclosed}
              onChange={(e) => setCompDisclosed(e.target.checked)}
              className="h-4 w-4"
            />
            Salary / Stipend is officially disclosed
          </label>
          {compDisclosed && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <Input
                label="Min (INR)"
                type="number"
                min={0}
                value={compMin}
                onChange={(e) => setCompMin(e.target.value)}
              />
              <Input
                label="Max (INR)"
                type="number"
                min={0}
                value={compMax}
                onChange={(e) => setCompMax(e.target.value)}
              />
              <Select
                label="Frequency"
                value={compFreq}
                onChange={(e) => setCompFreq(e.target.value as 'YEARLY' | 'MONTHLY')}
                options={[
                  { value: 'YEARLY', label: 'Yearly (CTC)' },
                  { value: 'MONTHLY', label: 'Monthly (Stipend)' },
                ]}
              />
              <Input
                label="Display text (optional)"
                value={compText}
                onChange={(e) => setCompText(e.target.value)}
                placeholder="e.g. 6 – 8 LPA"
              />
            </div>
          )}
        </div>
      </section>

      {/* Section B: Eligibility */}
      <section className="rounded-[12px] border border-border bg-surface p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-bold text-navy border-b border-border pb-2">B. Eligibility</h2>

        <MultiTagInput
          label="Qualifications"
          values={qualifications}
          onChange={setQualifications}
          suggestions={COMMON_QUALIFICATIONS}
        />

        <MultiTagInput
          label="Eligible Branches"
          values={branches}
          onChange={setBranches}
          suggestions={COMMON_BRANCHES}
        />

        <div>
          <label className="mb-1.5 block text-sm font-medium text-navy">Eligible Batch Years</label>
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
                  className={`rounded-full border px-3 py-1 text-xs font-semibold cursor-pointer ${
                    active
                      ? 'border-primary bg-primary text-white'
                      : 'border-border bg-canvas text-navy'
                  }`}
                >
                  {yr}
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-[10px] border border-border bg-canvas p-4 space-y-3">
          <label className="flex items-center gap-2 text-sm font-semibold text-navy cursor-pointer">
            <input
              type="checkbox"
              checked={expDisclosed}
              onChange={(e) => setExpDisclosed(e.target.checked)}
              className="h-4 w-4"
            />
            Experience range is disclosed
          </label>
          {expDisclosed && (
            <div className="grid grid-cols-2 gap-3 max-w-sm">
              <Input
                label="Min Years"
                type="number"
                min={0}
                max={50}
                value={expMin}
                onChange={(e) => setExpMin(e.target.value)}
              />
              <Input
                label="Max Years"
                type="number"
                min={0}
                max={50}
                value={expMax}
                onChange={(e) => setExpMax(e.target.value)}
              />
            </div>
          )}
        </div>

        <MultiTagInput
          label="Required Skills (used to match study resources)"
          values={skills}
          onChange={setSkills}
          suggestions={['java', 'python', 'javascript', 'typescript', 'react', 'node.js', 'sql', 'dsa', 'aws']}
        />

        <Input
          label="Other Criteria (only when confirmed by source)"
          value={otherCriteria}
          onChange={(e) => setOtherCriteria(e.target.value)}
          placeholder="e.g. No active backlogs"
        />
      </section>

      {/* Section C: Description */}
      <section className="rounded-[12px] border border-border bg-surface p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-bold text-navy border-b border-border pb-2">
          C. Description (Markdown supported, strictly sanitized)
        </h2>
        <Textarea label="Job Overview" rows={4} value={overview} onChange={(e) => setOverview(e.target.value)} />
        <Textarea
          label="Key Responsibilities"
          rows={4}
          value={responsibilities}
          onChange={(e) => setResponsibilities(e.target.value)}
          placeholder="- Bullet point one&#10;- Bullet point two"
        />
        <Textarea
          label="Required Qualifications"
          rows={3}
          value={requiredQualifications}
          onChange={(e) => setRequiredQualifications(e.target.value)}
        />
        <Textarea
          label="Preferred Qualifications"
          rows={3}
          value={preferredQualifications}
          onChange={(e) => setPreferredQualifications(e.target.value)}
        />
        <Textarea
          label="Selection Process"
          rows={3}
          value={selectionProcess}
          onChange={(e) => setSelectionProcess(e.target.value)}
        />
        <Textarea
          label="Additional Details"
          rows={2}
          value={additionalDetails}
          onChange={(e) => setAdditionalDetails(e.target.value)}
        />
        <Textarea
          label="About Company"
          rows={3}
          value={aboutCompany}
          onChange={(e) => setAboutCompany(e.target.value)}
        />
      </section>

      {/* Section D: Application & Verification */}
      <section className="rounded-[12px] border border-border bg-surface p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-bold text-navy border-b border-border pb-2">
          D. Application &amp; Source Verification
        </h2>
        <Input
          label="Official Apply URL (HTTPS only) *"
          type="url"
          value={applyUrl}
          onChange={(e) => setApplyUrl(e.target.value)}
          onBlur={() => void checkDuplicates()}
          placeholder="https://careers.company.com/job/..."
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Official Source URL (evidence) *"
            type="url"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="https://..."
          />
          <Input
            label="External Reference / Job ID (optional)"
            value={externalRef}
            onChange={(e) => setExternalRef(e.target.value)}
            onBlur={() => void checkDuplicates()}
          />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label="Deadline Mode"
            value={deadlineMode}
            onChange={(e) => setDeadlineMode(e.target.value as DeadlineMode)}
            options={[
              { value: 'SPECIFIC_DATE', label: 'Specific Date (end of day IST)' },
              { value: 'OPEN_UNTIL_FILLED', label: 'Open until filled' },
              { value: 'NOT_DISCLOSED', label: 'Not disclosed' },
            ]}
          />
          {deadlineMode === 'SPECIFIC_DATE' && (
            <Input
              label="Last Date *"
              type="date"
              value={deadlineInput}
              onChange={(e) => setDeadlineInput(e.target.value)}
              hint="Interpreted inclusive through 23:59:59 IST."
            />
          )}
        </div>
        <label className="flex items-start gap-2.5 rounded-[8px] border border-border bg-canvas p-3 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={editorConfirmed}
            onChange={(e) => setEditorConfirmed(e.target.checked)}
            className="mt-1 h-4 w-4"
          />
          <span className="text-navy">
            I have verified this role, deadline, and HTTPS Apply URL against the official employer source.
          </span>
        </label>
      </section>

      {/* Section E: Media */}
      <section className="rounded-[12px] border border-border bg-surface p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-bold text-navy border-b border-border pb-2">
          E. Media (JPEG/PNG/WebP, max 5 MB each)
        </h2>

        <div className="flex flex-wrap gap-3">
          <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[8px] border border-border bg-canvas px-4 text-sm font-medium text-navy hover:bg-slate-100">
            <Upload className="h-4 w-4" />
            {uploadingMedia ? 'Uploading...' : 'Upload Featured Banner'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={uploadingMedia}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleMediaUpload(file, 'featured');
              }}
            />
          </label>
          <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[8px] border border-border bg-canvas px-4 text-sm font-medium text-navy hover:bg-slate-100">
            <Upload className="h-4 w-4" />
            Add Gallery Image ({galleryImages.length}/5)
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={uploadingMedia || galleryImages.length >= 5}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleMediaUpload(file, 'gallery');
              }}
            />
          </label>
        </div>

        {featuredImage && (
          <div className="rounded-[10px] border border-border bg-canvas p-3 flex flex-col gap-3 sm:flex-row sm:items-center">
            <img
              src={featuredImage.url}
              alt={featuredImage.altText}
              className="h-20 w-32 rounded object-cover border border-border shrink-0"
            />
            <div className="flex-1 space-y-2">
              <Input
                label="Featured Alt Text *"
                value={featuredImage.altText}
                onChange={(e) => setFeaturedImage({ ...featuredImage, altText: e.target.value })}
              />
              <Input
                label="Caption (optional)"
                value={featuredImage.caption || ''}
                onChange={(e) => setFeaturedImage({ ...featuredImage, caption: e.target.value })}
              />
            </div>
            <button
              type="button"
              onClick={() => setFeaturedImage(null)}
              className="text-danger hover:bg-red-50 p-2 rounded cursor-pointer"
              aria-label="Remove featured image"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        )}

        {galleryImages.map((img, idx) => (
          <div
            key={`${img.url}-${idx}`}
            className="rounded-[10px] border border-border bg-canvas p-3 flex flex-col gap-3 sm:flex-row sm:items-center"
          >
            <img src={img.url} alt={img.altText} className="h-16 w-24 rounded object-cover border border-border" />
            <Input
              label="Alt Text"
              value={img.altText}
              onChange={(e) =>
                setGalleryImages((prev) =>
                  prev.map((g, i) => (i === idx ? { ...g, altText: e.target.value } : g))
                )
              }
            />
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() =>
                  setGalleryImages((prev) => {
                    const next = [...prev];
                    [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                    return next;
                  })
                }
                className="p-2 rounded border border-border bg-surface disabled:opacity-40 cursor-pointer"
                aria-label="Move image up"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={idx === galleryImages.length - 1}
                onClick={() =>
                  setGalleryImages((prev) => {
                    const next = [...prev];
                    [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                    return next;
                  })
                }
                className="p-2 rounded border border-border bg-surface disabled:opacity-40 cursor-pointer"
                aria-label="Move image down"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setGalleryImages((prev) => prev.filter((_, i) => i !== idx))}
                className="p-2 rounded text-danger hover:bg-red-50 cursor-pointer"
                aria-label="Remove image"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </section>

      {/* Section F: Study Resource Integration */}
      <section className="rounded-[12px] border border-border bg-surface p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-bold text-navy border-b border-border pb-2">
          F. Study Resource Integration
        </h2>
        <p className="text-xs text-muted">
          Published resources matching your job skills are automatically suggested. Pin specific guides or exclude irrelevant matches.
        </p>

        <div className="space-y-2">
          {suggestedResources.map((r) => {
            const pinned = pinnedResourceIds.includes(r.id);
            return (
              <div
                key={r.id}
                className="flex items-center justify-between gap-3 rounded-[8px] border border-border bg-canvas px-3.5 py-2.5 text-sm"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-navy truncate">{r.title}</div>
                  <div className="text-xs text-accent">
                    {pinned ? 'Manually pinned' : `Matched: ${(r.matchedSkills ?? []).join(', ')}`}
                  </div>
                </div>
                <div className="flex gap-2 shrink-0">
                  {pinned ? (
                    <button
                      type="button"
                      onClick={() => setPinnedResourceIds((prev) => prev.filter((id) => id !== r.id))}
                      className="text-xs font-medium text-muted hover:text-navy cursor-pointer"
                    >
                      Unpin
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPinnedResourceIds((prev) => [...prev, r.id])}
                      className="text-xs font-medium text-primary hover:underline cursor-pointer"
                    >
                      Pin
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setPinnedResourceIds((prev) => prev.filter((id) => id !== r.id));
                      setExcludedResourceIds((prev) => [...prev, r.id]);
                    }}
                    className="text-xs font-medium text-danger hover:underline cursor-pointer"
                  >
                    Exclude
                  </button>
                </div>
              </div>
            );
          })}
          {suggestedResources.length === 0 && (
            <p className="text-xs text-muted">No skill-matched published resources yet (valid — will not block publishing).</p>
          )}
        </div>

        <Select
          label="Manually Attach a Published Resource"
          value=""
          onChange={(e) => {
            const id = e.target.value;
            if (!id) return;
            setExcludedResourceIds((prev) => prev.filter((x) => x !== id));
            setPinnedResourceIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
          }}
          placeholder="Search/select resource to pin..."
          options={allPublishedResources.map((r) => ({ value: r.id, label: r.title }))}
        />
      </section>

      {/* Section G: Publishing & SEO */}
      <section className="rounded-[12px] border border-border bg-surface p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-bold text-navy border-b border-border pb-2">
          G. Publishing, Lifecycle &amp; SEO
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="SEO Title (optional)"
            value={seoTitle}
            onChange={(e) => setSeoTitle(e.target.value)}
            maxLength={120}
          />
          <Input
            label={slugLocked ? 'Slug (Locked after first publish)' : 'Suggested Slug'}
            value={slugLocked ? slug : suggestedSlug}
            disabled={slugLocked}
            onChange={(e) => setSuggestedSlug(e.target.value)}
          />
        </div>
        <Textarea
          label="SEO Meta Description (optional)"
          rows={2}
          maxLength={320}
          value={seoDescription}
          onChange={(e) => setSeoDescription(e.target.value)}
        />
        <label className="flex items-center gap-2 text-sm font-medium text-navy cursor-pointer">
          <input
            type="checkbox"
            checked={isFeatured}
            onChange={(e) => setIsFeatured(e.target.checked)}
            className="h-4 w-4"
          />
          Feature this job on the homepage
        </label>

        {/* Schedule & lifecycle actions */}
        <div className="border-t border-border pt-4 flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[200px]">
            <Input
              label="Schedule Publication (optional)"
              type="datetime-local"
              value={scheduleInput}
              onChange={(e) => setScheduleInput(e.target.value)}
            />
          </div>
          <Button type="button" variant="outline" disabled={!scheduleInput} onClick={() => void handleSchedule()}>
            Schedule
          </Button>
          {jobId && editorialState === 'PUBLISHED' && (
            <>
              <Button type="button" variant="outline" onClick={() => void handleLifecycleAction('expire')}>
                Expire Now
              </Button>
              <Button type="button" variant="outline" onClick={() => void handleLifecycleAction('archive')}>
                Archive
              </Button>
              <Button type="button" variant="outline" onClick={() => void handleLifecycleAction('reopen')}>
                Reopen / Extend
              </Button>
              <Button type="button" variant="danger" onClick={() => void handleLifecycleAction('withdraw')}>
                Withdraw
              </Button>
            </>
          )}
        </div>
      </section>

      {/* Inline Add Company Modal */}
      <Modal
        open={companyModalOpen}
        onClose={() => setCompanyModalOpen(false)}
        title="Add New Company"
        description="Your job draft will not be lost."
      >
        <div className="space-y-4">
          <Input label="Company Name *" value={newCompName} onChange={(e) => setNewCompName(e.target.value)} />
          <Input
            label="Careers Website URL"
            type="url"
            value={newCompWebsite}
            onChange={(e) => setNewCompWebsite(e.target.value)}
            placeholder="https://careers.company.com"
          />
          <Textarea
            label="Short Company Summary"
            rows={3}
            value={newCompSummary}
            onChange={(e) => setNewCompSummary(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCompanyModalOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={() => void handleCreateCompany()}>
              Save Company
            </Button>
          </div>
        </div>
      </Modal>

      {/* Private Draft Preview Modal */}
      <Modal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title="Draft Preview (Private, noindex)"
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-3 text-sm">
          <div className="text-xs font-semibold text-muted uppercase">
            {companies.find((c) => c.id === companyId)?.name || 'Company not selected'}
          </div>
          <h3 className="text-2xl font-extrabold text-navy">{title || 'Untitled Role'}</h3>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5">{employmentType}</span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5">{workMode}</span>
            {locations.map((l) => (
              <span key={l.label} className="rounded-full bg-primary-soft px-2.5 py-0.5 text-primary">
                {l.label}
              </span>
            ))}
          </div>
          <p className="text-muted whitespace-pre-line">{overview || 'No overview entered yet.'}</p>
        </div>
      </Modal>
    </div>
  );
}
