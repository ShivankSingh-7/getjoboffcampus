'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ExternalLink, Plus } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import type { ResourceDetailDTO } from '@/lib/types';
import { getResourceCategoryLabel } from '@/lib/constants';
import { StatusPill } from '@/components/ui/primitives';

export default function AdminResourcesPage() {
  const [items, setItems] = useState<ResourceDetailDTO[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void apiFetch<ResourceDetailDTO[]>('/admin/resources?limit=50').then((res) => {
      if (res.ok && Array.isArray(res.data)) setItems(res.data);
      setLoading(false);
    });
  }, []);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy">Manage Study Resources</h1>
          <p className="text-sm text-muted">Cheat sheets, notes, interview guides, PDFs, and roadmaps.</p>
        </div>
        <Link
          href="/admin/resources/new"
          className="inline-flex min-h-[42px] items-center gap-2 rounded-[8px] bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-hover"
        >
          <Plus className="h-4 w-4" /> New Resource
        </Link>
      </div>

      <div className="rounded-[12px] border border-border bg-surface overflow-x-auto">
        <table className="w-full text-left text-sm min-w-[680px]">
          <thead className="bg-canvas text-xs uppercase text-muted border-b border-border">
            <tr>
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">State</th>
              <th className="px-4 py-3 text-right">Views</th>
              <th className="px-4 py-3 text-right">Downloads</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-muted">
                  Loading resources...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-muted">
                  No study resources created yet.
                </td>
              </tr>
            ) : (
              items.map((r) => (
                <tr key={r.id} className="hover:bg-canvas/50">
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/resources/${r.id}/edit`}
                      className="font-semibold text-navy hover:text-accent"
                    >
                      {r.title}
                    </Link>
                    <div className="text-xs text-muted">{r.tags.slice(0, 4).join(', ')}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted">
                    {getResourceCategoryLabel(r.category)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusPill status={r.editorialState ?? 'DRAFT'} />
                  </td>
                  <td className="px-4 py-3 text-right text-muted">{r.stats?.views ?? 0}</td>
                  <td className="px-4 py-3 text-right font-medium text-navy">
                    {r.stats?.downloads ?? 0}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {r.editorialState === 'PUBLISHED' && (
                        <Link
                          href={`/resources/${r.slug}`}
                          target="_blank"
                          className="rounded p-1.5 text-muted hover:text-accent"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </Link>
                      )}
                      <Link
                        href={`/admin/resources/${r.id}/edit`}
                        className="rounded-[6px] border border-border px-2.5 py-1 text-xs font-semibold text-navy hover:bg-slate-50"
                      >
                        Edit
                      </Link>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
