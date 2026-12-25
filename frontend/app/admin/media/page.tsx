'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { FileText, ShieldAlert, Trash2, Upload } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { uploadAssetWithProgress, type UploadFolder } from '@/lib/upload';
import { useAuth } from '@/components/providers/AuthProvider';
import { hasAdminPermission } from '@/lib/permissions';
import { formatBytes, formatDateIST, optimizeCloudinaryImageUrl } from '@/lib/format';
import { useToast } from '@/components/providers/ToastProvider';

interface AssetRow {
  id: string;
  provider: string;
  resourceType: 'image' | 'raw';
  format: string;
  folder: string;
  bytes: number;
  url: string;
  visibility: 'public' | 'private';
  referenceCount: number;
  createdAt: string;
}

export default function AdminMediaPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [assets, setAssets] = useState<AssetRow[]>([]);
  const [folder, setFolder] = useState('all');
  const [uploadFolder, setUploadFolder] = useState<UploadFolder>('job-images');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadAssets = useCallback(async () => {
    setLoading(true);
    const res = await apiFetch<AssetRow[]>(`/admin/assets?folder=${encodeURIComponent(folder)}`);
    if (res.ok && Array.isArray(res.data)) setAssets(res.data);
    setLoading(false);
  }, [folder]);

  useEffect(() => {
    void loadAssets();
  }, [loadAssets]);

  if (!hasAdminPermission(user, 'media.manage')) {
    return (
      <div className="rounded-[12px] border border-red-200 bg-red-50 p-6 text-sm text-danger flex items-center gap-3">
        <ShieldAlert className="h-5 w-5" />
        <span>You do not have permission to manage media &amp; PDFs (HTTP 403).</span>
      </div>
    );
  }

  const handleUpload = async (file: File) => {
    setUploading(true);
    setUploadProgress(0);
    setUploadError('');
    const result = await uploadAssetWithProgress({
      file,
      folder: uploadFolder,
      visibility: 'public',
      onProgress: setUploadProgress,
    });
    setUploading(false);
    if (!result.ok) {
      setUploadError(result.error);
      showToast(result.error, 'error');
      return;
    }
    setUploadProgress(0);
    showToast('File uploaded.', 'success');
    void loadAssets();
  };

  const handleDelete = async (a: AssetRow) => {
    if (a.referenceCount > 0) {
      showToast('This file is still referenced by published content and cannot be deleted.', 'error');
      return;
    }
    if (!window.confirm(`Permanently delete this ${a.format.toUpperCase()} file from ${a.folder}?`)) {
      return;
    }
    const res = await apiFetch(`/admin/assets/${a.id}`, { method: 'DELETE' });
    if (!res.ok) {
      showToast(res.error?.message || 'Could not delete file.', 'error');
      return;
    }
    showToast('File deleted.', 'info');
    void loadAssets();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy">Media &amp; PDFs</h1>
          <p className="text-sm text-muted">
            Upload images, thumbnails, and PDF guides. Files still referenced by published content are protected from deletion.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={uploadFolder}
            onChange={(e) => setUploadFolder(e.target.value as UploadFolder)}
            className="min-h-[40px] rounded-[8px] border border-border bg-surface px-3 text-xs font-medium"
          >
            <option value="job-images">job-images</option>
            <option value="company-logos">company-logos</option>
            <option value="resource-thumbnails">resource-thumbnails</option>
            <option value="cheat-sheets">cheat-sheets (PDF)</option>
            <option value="short-notes">short-notes (PDF)</option>
            <option value="interview-materials">interview-materials (PDF)</option>
          </select>
          <label className={`inline-flex min-h-[40px] items-center gap-2 rounded-[8px] bg-primary px-4 text-xs font-semibold text-white ${uploading ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:bg-primary-hover'}`}>
            <Upload className="h-4 w-4" />
            {uploading ? `Uploading ${uploadProgress}%...` : 'Upload File'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf,.pdf"
              className="sr-only"
              disabled={uploading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleUpload(file);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </div>

      {uploading && (
        <div className="space-y-1">
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div className="h-full bg-primary transition-all duration-150" style={{ width: `${uploadProgress}%` }} />
          </div>
          <p className="text-xs text-muted">Uploading directly to cloud storage… {uploadProgress}%</p>
        </div>
      )}
      {uploadError && (
        <div className="rounded-[8px] border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-danger">
          {uploadError}
        </div>
      )}

      <div className="flex gap-2 flex-wrap">
        {['all', 'job-images', 'company-logos', 'resource-thumbnails', 'cheat-sheets', 'short-notes', 'interview-materials'].map(
          (f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFolder(f)}
              className={`rounded-full border px-3 py-1 text-xs font-medium cursor-pointer ${
                folder === f
                  ? 'border-primary bg-primary text-white'
                  : 'border-border bg-surface text-navy'
              }`}
            >
              {f}
            </button>
          )
        )}
      </div>

      {loading ? (
        <div className="text-sm text-muted py-6">Loading media library...</div>
      ) : assets.length === 0 ? (
        <div className="rounded-[12px] border border-border bg-surface p-8 text-center text-sm text-muted">
          No uploaded files in this folder yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {assets.map((a) => (
            <div
              key={a.id}
              className="rounded-[12px] border border-border bg-surface p-4 flex flex-col gap-3"
            >
              <div className="flex h-36 items-center justify-center overflow-hidden rounded-[8px] border border-border bg-canvas">
                {a.resourceType === 'image' ? (
                  <img
                    src={optimizeCloudinaryImageUrl(a.url, 400)}
                    alt={`${a.folder} asset`}
                    className="h-full w-full object-contain"
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-1 text-accent">
                    <FileText className="h-10 w-10" />
                    <span className="text-xs font-bold uppercase">{a.format}</span>
                  </div>
                )}
              </div>

              <div className="text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-navy truncate">{a.folder}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      a.visibility === 'public'
                        ? 'bg-green-50 text-success'
                        : 'bg-amber-50 text-warning'
                    }`}
                  >
                    {a.visibility}
                  </span>
                </div>
                <div className="text-muted">
                  {formatBytes(a.bytes)} · {formatDateIST(a.createdAt)}
                </div>
                <div className={a.referenceCount > 0 ? 'font-semibold text-primary' : 'text-muted'}>
                  {a.referenceCount > 0
                    ? `In use (${a.referenceCount} reference${a.referenceCount === 1 ? '' : 's'})`
                    : 'Unreferenced'}
                </div>
              </div>

              <div className="mt-auto flex items-center justify-end pt-2 border-t border-border">
                <button
                  type="button"
                  disabled={a.referenceCount > 0}
                  onClick={() => void handleDelete(a)}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[8px] border border-red-200 bg-red-50 px-3 text-xs font-semibold text-danger hover:bg-red-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
