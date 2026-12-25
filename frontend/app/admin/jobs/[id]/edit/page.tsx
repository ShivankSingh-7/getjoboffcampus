'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import type { JobDetailDTO } from '@/lib/types';
import { JobEditorForm } from '@/components/admin/JobEditorForm';

export default function EditJobPage() {
  const { id } = useParams<{ id: string }>();
  const [job, setJob] = useState<JobDetailDTO | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    void apiFetch<JobDetailDTO>(`/admin/jobs/${id}`).then((res) => {
      if (res.ok && res.data) setJob(res.data);
      else setError(res.error?.message || 'Job not found.');
    });
  }, [id]);

  if (error) return <div className="text-sm text-danger">{error}</div>;
  if (!job) return <div className="text-sm text-muted">Loading job...</div>;
  return <JobEditorForm existingJob={job} />;
}
