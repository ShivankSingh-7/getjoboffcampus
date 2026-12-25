'use client';

import { apiFetch } from './api';

export type UploadFolder =
  | 'company-logos'
  | 'job-images'
  | 'resource-thumbnails'
  | 'cheat-sheets'
  | 'short-notes'
  | 'interview-materials';

export interface UploadedAssetResponse {
  id: string;
  provider?: string;
  providerPublicId?: string;
  resourceType?: 'image' | 'raw';
  deliveryType?: 'upload' | 'authenticated';
  format?: string;
  bytes: number;
  width?: number;
  height?: number;
  url: string;
  visibility?: 'public' | 'private';
  originalName: string;
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_PDF_BYTES = 10 * 1024 * 1024;

function readCsrfCookie(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.split('; ').find((r) => r.startsWith('gjo_csrf='));
  return match ? decodeURIComponent(match.split('=').slice(1).join('=')) : null;
}

/**
 * Uploads an image (≤ 5 MB) or PDF (≤ 10 MB) with live progress percentage (0–100).
 * In production with Cloudinary configured, uses signed direct-to-Cloudinary upload
 * to bypass Vercel's 4.5 MB serverless request body limit, then verifies server-side
 * before creating the MongoDB Asset document.
 */
export async function uploadAssetWithProgress(params: {
  file: File;
  folder: UploadFolder;
  visibility: 'public' | 'private';
  onProgress?: (percent: number) => void;
}): Promise<{ ok: true; data: UploadedAssetResponse } | { ok: false; error: string }> {
  const { file, folder, visibility, onProgress } = params;
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  const isImage =
    ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type.toLowerCase()) ||
    /\.(jpe?g|png|webp)$/i.test(file.name);

  if (!isPdf && !isImage) {
    return { ok: false, error: 'Unsupported file type. Select a JPEG, PNG, WebP image or a PDF file.' };
  }
  const kind: 'pdf' | 'image' = isPdf ? 'pdf' : 'image';
  const maxBytes = isPdf ? MAX_PDF_BYTES : MAX_IMAGE_BYTES;
  if (file.size === 0) {
    return { ok: false, error: 'The selected file is empty.' };
  }
  if (file.size > maxBytes) {
    return {
      ok: false,
      error: `File is too large (${(file.size / (1024 * 1024)).toFixed(1)} MB). Max allowed for ${
        isPdf ? 'PDFs is 10 MB' : 'images is 5 MB'
      }.`,
    };
  }

  onProgress?.(2);

  // 1. Ask backend for a short-lived signed direct upload payload
  const signRes = await apiFetch<{
    directUploadAvailable: boolean;
    mode: string;
    uploadUrl?: string;
    apiKey?: string;
    resourceType?: 'image' | 'raw';
    deliveryType?: 'upload' | 'authenticated';
    folder?: string;
    publicId?: string;
    timestamp?: number;
    signature?: string;
    expectedPublicId?: string;
  }>('/admin/assets/sign-upload', {
    method: 'POST',
    body: JSON.stringify({
      kind,
      fileSize: file.size,
      fileName: file.name,
      folder,
      visibility,
    }),
  });

  if (signRes.ok && signRes.data?.directUploadAvailable && signRes.data.uploadUrl) {
    const s = signRes.data;
    const directResult = await new Promise<
      { ok: true; publicId: string } | { ok: false; error: string }
    >((resolve) => {
      const xhr = new XMLHttpRequest();
      const fd = new FormData();
      fd.append('file', file);
      fd.append('api_key', s.apiKey!);
      fd.append('timestamp', String(s.timestamp!));
      fd.append('signature', s.signature!);
      fd.append('folder', s.folder!);
      fd.append('public_id', s.publicId!);
      fd.append('type', s.deliveryType!);

      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable) {
          const pct = Math.min(92, Math.max(5, Math.round((evt.loaded / evt.total) * 90)));
          onProgress?.(pct);
        }
      };

      xhr.onload = () => {
        let json: { public_id?: string; error?: { message?: string } } | null = null;
        try {
          json = JSON.parse(xhr.responseText);
        } catch {
          json = null;
        }
        if (xhr.status >= 200 && xhr.status < 300 && json?.public_id) {
          resolve({ ok: true, publicId: json.public_id });
        } else {
          const msg =
            json?.error?.message ||
            `Cloudinary upload failed (HTTP ${xhr.status}). Please check file and retry.`;
          resolve({ ok: false, error: msg });
        }
      };

      xhr.onerror = () =>
        resolve({ ok: false, error: 'Network error while uploading to Cloudinary. Please retry.' });
      xhr.ontimeout = () =>
        resolve({ ok: false, error: 'Upload timed out. Check your connection and try again.' });

      xhr.timeout = 120000;
      xhr.open('POST', s.uploadUrl!);
      xhr.send(fd);
    });

    if (!directResult.ok) {
      return { ok: false, error: directResult.error };
    }

    onProgress?.(95);

    // 2. Verify server-side & save Asset document in MongoDB
    const confirmRes = await apiFetch<UploadedAssetResponse>('/admin/assets/confirm-upload', {
      method: 'POST',
      body: JSON.stringify({
        publicId: directResult.publicId,
        resourceType: s.resourceType,
        deliveryType: s.deliveryType,
        folder,
        originalName: file.name,
      }),
    });

    if (!confirmRes.ok || !confirmRes.data) {
      return {
        ok: false,
        error: confirmRes.error?.message || 'Upload could not be verified on the server.',
      };
    }

    onProgress?.(100);
    return { ok: true, data: confirmRes.data };
  }

  // Fallback for local dev without Cloudinary credentials (proxied multipart upload with progress)
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    const fd = new FormData();
    fd.append('file', file);
    fd.append('folder', folder);
    fd.append('visibility', visibility);

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable) {
        onProgress?.(Math.min(95, Math.max(5, Math.round((evt.loaded / evt.total) * 95))));
      }
    };

    xhr.onload = () => {
      let json: { data?: UploadedAssetResponse; error?: { message?: string } } | null = null;
      try {
        json = JSON.parse(xhr.responseText);
      } catch {
        json = null;
      }
      if (xhr.status >= 200 && xhr.status < 300 && json?.data) {
        onProgress?.(100);
        resolve({ ok: true, data: json.data });
        return;
      }
      if (xhr.status === 413) {
        resolve({
          ok: false,
          error: 'Upload rejected: file exceeds server request limit (413). Ensure Cloudinary is configured for direct upload.',
        });
        return;
      }
      resolve({
        ok: false,
        error: json?.error?.message || `Upload failed (HTTP ${xhr.status}).`,
      });
    };

    xhr.onerror = () => resolve({ ok: false, error: 'Network error during file upload.' });
    xhr.open('POST', '/api/v1/admin/assets/upload');
    xhr.withCredentials = true;
    const csrf = readCsrfCookie();
    if (csrf) xhr.setRequestHeader('X-CSRF-Token', csrf);
    xhr.send(fd);
  });
}
