'use client';

import React, { useState } from 'react';
import { Download, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { isOwner } from '@/lib/permissions';
import { Button } from '@/components/ui/primitives';
import { useToast } from '@/components/providers/ToastProvider';

export default function OwnerExportPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [exporting, setExporting] = useState(false);

  if (!isOwner(user)) {
    return (
      <div className="rounded-[12px] border border-red-200 bg-red-50 p-6 text-sm text-danger flex items-center gap-3">
        <ShieldAlert className="h-5 w-5" />
        <span>Owner access required (HTTP 403). Admins cannot export the platform database.</span>
      </div>
    );
  }

  const handleExport = async () => {
    if (
      !window.confirm(
        'Generate and download a full JSON export of platform data? This action will be recorded in the security audit log.'
      )
    ) {
      return;
    }

    setExporting(true);
    try {
      const res = await fetch('/api/v1/admin/owner/export', { credentials: 'include' });
      if (!res.ok) {
        showToast('Data export failed or was denied.', 'error');
        setExporting(false);
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `getjoboffcampus-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('Platform export downloaded.', 'success');
    } catch {
      showToast('Could not complete export.', 'error');
    }
    setExporting(false);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-navy">Platform Data Export</h1>
        <p className="text-sm text-muted">
          Owner-exclusive backup download for jobs, companies, study resources, reports, settings, legal pages, user metadata, and aggregate analytics.
        </p>
      </div>

      <div className="rounded-[12px] border border-border bg-surface p-6 space-y-4">
        <div className="flex items-start gap-3 rounded-[10px] border border-green-200 bg-green-50 p-4 text-sm text-success">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
          <p>
            Security safeguard: database credentials, JWT secrets, Cloudinary API keys, refresh tokens, and password hashes are <strong>never</strong> included in exported files.
          </p>
        </div>

        <Button loading={exporting} onClick={() => void handleExport()}>
          <Download className="h-4 w-4" /> Download Full JSON Export
        </Button>
      </div>
    </div>
  );
}
