'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import type { ResourceDetailDTO } from '@/lib/types';
import { ResourceEditorForm } from '@/components/admin/ResourceEditorForm';

export default function EditResourcePage() {
  const { id } = useParams<{ id: string }>();
  const [resource, setResource] = useState<ResourceDetailDTO | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    void apiFetch<ResourceDetailDTO>(`/admin/resources/${id}`).then((res) => {
      if (res.ok && res.data) setResource(res.data);
      else setError(res.error?.message || 'Resource not found.');
    });
  }, [id]);

  if (error) return <div className="text-sm text-danger">{error}</div>;
  if (!resource) return <div className="text-sm text-muted">Loading resource...</div>;
  return <ResourceEditorForm existing={resource} />;
}
