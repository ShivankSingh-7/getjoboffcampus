'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import { apiFetch } from '@/lib/api';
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

  const loadCompanies = useCallback(async () => {
    const res = await apiFetch<CompanyDTO[]>('/admin/companies?limit=100');
    if (res.ok && Array.isArray(res.data)) setCompanies(res.data);
  }, []);

  useEffect(() => {
    void loadCompanies();
  }, [loadCompanies]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setWebsite('');
    setSummary('');
    setLogoUrl('');
    setLogoAssetId('');
    setModalOpen(true);
  };

  const openEdit = (c: CompanyDTO) => {
    setEditing(c);
    setName(c.name);
    setWebsite(c.website);
    setSummary(c.summary);
    setLogoUrl(c.logoUrl);
    setLogoAssetId('');
    setModalOpen(true);
  };

  const handleLogoUpload = async (file: File) => {
    setUploading(true);
    const fd = new FormData();
    fd.append('file', file);
    fd.append('folder', 'company-logos');
    fd.append('visibility', 'public');
    const res = await apiFetch<{ id: string; url: string }>('/admin/assets/upload', {
      method: 'POST',
      body: fd,
    });
    setUploading(false);
    if (res.ok && res.data) {
      setLogoAssetId(res.data.id);
      setLogoUrl(res.data.url);
      showToast('Logo uploaded.', 'success');
    } else {
      showToast(res.error?.message || 'Logo upload failed.', 'error');
    }
  };

  const handleSave = async () => {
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
    if (!res.ok) {
      showToast(res.error?.message || 'Failed to save company.', 'error');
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
        <Button onClick={openCreate}>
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
              <Button size="sm" variant="outline" onClick={() => openEdit(c)}>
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
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Company' : 'Add Company'}
      >
        <div className="space-y-4">
          <Input label="Company Name *" value={name} onChange={(e) => setName(e.target.value)} />
          <Input label="Website URL" value={website} onChange={(e) => setWebsite(e.target.value)} />
          <Textarea label="Summary" rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} />
          <div className="flex items-center gap-3">
            <CompanyAvatar name={name || 'CO'} logoUrl={logoUrl} />
            <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[8px] border border-border bg-canvas px-3 text-xs font-semibold text-navy">
              <Upload className="h-3.5 w-3.5" />
              {uploading ? 'Uploading...' : 'Upload Logo'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleLogoUpload(f);
                }}
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void handleSave()}>Save</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
