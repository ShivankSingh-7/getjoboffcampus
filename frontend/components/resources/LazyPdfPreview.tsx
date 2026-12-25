'use client';

import React, { useState } from 'react';
import { Eye, EyeOff, FileDown } from 'lucide-react';
import { formatBytes } from '@/lib/format';

export function LazyPdfPreview({
  slug,
  fileName,
  bytes,
}: {
  slug: string;
  fileName?: string;
  bytes?: number | null;
}) {
  const [showPreview, setShowPreview] = useState(false);
  const downloadHref = `/api/v1/resources/${encodeURIComponent(slug)}/download`;
  const previewHref = `${downloadHref}?preview=1`;

  return (
    <div className="rounded-[12px] border border-teal-200 bg-accent-soft/70 p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-navy">PDF Study Material</h2>
          <p className="text-xs text-muted mt-0.5">
            {fileName || `${slug}.pdf`}
            {bytes ? ` · ${formatBytes(bytes)}` : ''} · Free download, no account required
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowPreview((v) => !v)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-[8px] border border-teal-300 bg-surface px-4 text-sm font-semibold text-accent hover:bg-teal-50 cursor-pointer"
          >
            {showPreview ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            {showPreview ? 'Hide Preview' : 'Preview PDF'}
          </button>
          <a
            href={downloadHref}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-[8px] bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-hover transition-colors"
          >
            <FileDown className="h-4 w-4" aria-hidden="true" />
            Download PDF
          </a>
        </div>
      </div>

      {showPreview && (
        <div className="mt-4 overflow-hidden rounded-[10px] border border-border bg-white">
          <iframe
            src={previewHref}
            title={fileName || 'PDF Preview'}
            loading="lazy"
            className="h-[520px] w-full"
          />
          <div className="border-t border-border bg-canvas px-3 py-2 text-xs text-muted flex flex-wrap gap-x-3 gap-y-1">
            <span>Preview not rendering on your mobile browser?</span>
            <a
              href={previewHref}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-primary underline"
            >
              Open PDF in new tab
            </a>
            <a href={downloadHref} className="font-semibold text-accent underline">
              Download directly
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
