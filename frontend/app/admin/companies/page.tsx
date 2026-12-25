'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { uploadAssetWithProgress } from '@/lib/upload';
import type { CompanyDTO } from '@/lib/types';
import { Button, CompanyAvatar, Input, Textarea } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/providers/ToastProvider';

export default function AdminCompaniesPage() {
  const { showToast } = useToast();
  const [companies, setCompanies] = useState<CompanyDTO[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CompanyDTO | null>(null);

  const [name, setName] = useState('');
  const [website, setWebsite] = useState('');
  const [summary, setSummary] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [logoAssetId, setLogoAssetId] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const loadCompanies = useCallback(async () => {
    const res = await apiFetch<CompanyDTO[]>('/admin/companies?limit=100');
    if (res.ok && Array.isArray(res.data)) setCompanies(res.data);
  }, []);

  useEffect(() => {
    void loadCompanies();
  }, [loadCompanies]);

  const closeModal = useCallback(() => {
    if (saving || uploading) return;
    setModalOpen(false);
    setFormError('');
  }, [saving, uploading]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setWebsite('');
    setSummary('');
    setLogoUrl('');
    setLogoAssetId('');
    setFormError('');
    setUploadProgress(0);
    setModalOpen(true);
  };

  const openEdit = (c: CompanyDTO) => {
    setEditing(c);
    setName(c.name);
    setWebsite(c.website);
    setSummary(c.summary);
    setLogoUrl(c.logoUrl);
    setLogoAssetId('');
    setFormError('');
    setUploadProgress(0);
    setModalOpen(true);
  };

  const handleLogoUpload = async (file: File) => {
    setUploading(true);
    setUploadProgress(0);
    setFormError('');
    const result = await uploadAssetWithProgress({
      file,
      folder: 'company-logos',
      visibility: 'public',
      onProgress: setUploadProgress,
    });
    setUploading(false);
    if (!result.ok) {
      setFormError(result.error);
      showToast(result.error, 'error');
      return;
    }
    setLogoAssetId(result.data.id);
    setLogoUrl(result.data.url);
    showToast('Logo uploaded.', 'success');
  };

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (saving || uploading) return;
    if (!name.trim()) {
      setFormError('Company name is required.');
      return;
    }
    setFormError('');
    setSaving(true);
    const res = await apiFetch<CompanyDTO>(
      editing ? `/admin/companies/${editing.id}` : '/admin/companies',
      {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify({
          name: name.trim(),
          website: website.trim(),
          summary: summary.trim(),
          logoUrl: logoUrl.trim(),
          logoAssetId: logoAssetId || undefined,
        }),
      }
    );
    setSaving(false);
    if (!res.ok) {
      const msg = res.error?.message || 'Failed to save company.';
      setFormError(msg);
      showToast(msg, 'error');
      return;
    }
    setModalOpen(false);
    showToast(editing ? 'Company updated.' : 'Company added.', 'success');
    void loadCompanies();
  };

  const handleDelete = async (c: CompanyDTO) => {
    if (!window.confirm(`Delete "${c.name}"?`)) return;
    const res = await apiFetch(`/admin/companies/${c.id}`, { method: 'DELETE' });
    if (!res.ok) {
      showToast(res.error?.message || 'Cannot delete company.', 'error');
      return;
    }
    showToast('Company deleted.', 'info');
    void loadCompanies();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy">Companies</h1>
          <p className="text-sm text-muted">Add a company once and reuse its logo and summary across jobs.</p>
        </div>
        <Button type="button" onClick={openCreate}>
          <Plus className="h-4 w-4" /> Add Company
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {companies.map((c) => (
          <div key={c.id} className="rounded-[12px] border border-border bg-surface p-5 flex flex-col gap-3">
            <div className="flex items-start gap-3">
              <CompanyAvatar name={c.name} logoUrl={c.logoUrl} />
              <div className="min-w-0 flex-1">
                <h2 className="font-bold text-navy truncate">{c.name}</h2>
                <p className="text-xs text-muted">{c.jobCount ?? 0} linked job(s)</p>
              </div>
            </div>
            {c.summary && <p className="text-xs text-muted line-clamp-2">{c.summary}</p>}
            <div className="mt-auto flex items-center justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" size="sm" variant="outline" onClick={() => openEdit(c)}>
                Edit
              </Button>
              <button
                type="button"
                onClick={() => void handleDelete(c)}
                className="p-2 rounded text-danger hover:bg-red-50 cursor-pointer"
                aria-label={`Delete ${c.name}`}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={editing ? 'Edit Company' : 'Add Company'}
        closeOnBackdrop={false}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="rounded-[8px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-danger">
              {formError}
            </div>
          )}
          <Input
            label="Company Name *"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Microsoft"
          />
          <Input
            label="Website URL"
            type="url"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            placeholder="https://careers.company.com"
          />
          <Textarea
            label="Summary"
            rows={3}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Brief description of the company..."
          />
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <CompanyAvatar name={name || 'CO'} logoUrl={logoUrl} />
              <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[8px] border border-border bg-canvas px-3 text-xs font-semibold text-navy hover:bg-slate-100">
                <Upload className="h-3.5 w-3.5" />
                {uploading ? `Uploading ${uploadProgress}%...` : 'Upload Logo'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  disabled={uploading}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleLogoUpload(f);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
            {uploading && (
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full bg-primary transition-all duration-150"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={saving || uploading} onClick={closeModal}>
              Cancel
            </Button>
            <Button type="submit" loading={saving} disabled={uploading}>
              {editing ? 'Save Changes' : 'Save Company'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
