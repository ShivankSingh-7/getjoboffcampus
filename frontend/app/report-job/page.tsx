'use client';

import React, { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, Flag } from 'lucide-react';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Button, Input, Select, Textarea } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';

function ReportJobFormInner() {
  const params = useSearchParams();
  const [jobSlug, setJobSlug] = useState(params.get('job') || '');
  const [reason, setReason] = useState('expired');
  const [message, setMessage] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    const res = await apiFetch<{ message: string }>('/reports', {
      method: 'POST',
      body: JSON.stringify({
        jobSlug: jobSlug.trim() || undefined,
        reason,
        message: message.trim(),
        contactEmail: contactEmail.trim() || '',
      }),
    });

    setSubmitting(false);
    if (!res.ok) {
      setError(res.error?.message || 'Could not submit report. Please check your details.');
      return;
    }
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <div className="mx-auto max-w-lg rounded-[12px] border border-green-200 bg-green-50 p-8 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-success" />
        <h1 className="mt-3 text-2xl font-bold text-navy">Report Submitted</h1>
        <p className="mt-2 text-sm text-text">
          Thank you for helping keep Get Jobs Offcampus accurate and safe. Our editorial team will review this report shortly.
        </p>
        <Link
          href="/jobs"
          className="mt-5 inline-flex min-h-[42px] items-center rounded-[8px] bg-primary px-5 text-sm font-semibold text-white"
        >
          Back to Jobs
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto max-w-xl rounded-[12px] border border-border bg-surface p-6 sm:p-8 space-y-5"
    >
      <div className="flex items-center gap-2.5">
        <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-red-50 text-danger">
          <Flag className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-extrabold text-navy">Report a Job</h1>
          <p className="text-sm text-muted">
            Flag expired postings, broken links, inaccurate info, or suspicious listings.
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-[8px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      <Input
        label="Job Slug or URL Identifier (optional)"
        value={jobSlug}
        onChange={(e) => setJobSlug(e.target.value)}
        placeholder="e.g. microsoft-software-engineer-2026-a1b2c3"
      />

      <Select
        label="Reason *"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        options={[
          { value: 'expired', label: 'Opening has expired / closed' },
          { value: 'wrong_link', label: 'Apply link is broken or wrong' },
          { value: 'incorrect_info', label: 'Eligibility / salary / date is incorrect' },
          { value: 'suspicious', label: 'Suspicious or requests fees' },
          { value: 'other', label: 'Other issue' },
        ]}
      />

      <Textarea
        label="Details *"
        rows={4}
        required
        minLength={10}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="Briefly explain what is incorrect or what you noticed on the official portal..."
      />

      <Input
        label="Your Email (optional)"
        type="email"
        value={contactEmail}
        onChange={(e) => setContactEmail(e.target.value)}
        placeholder="Only if you want a follow-up"
      />

      <Button type="submit" loading={submitting} className="w-full">
        Submit Report
      </Button>
    </form>
  );
}

export default function ReportJobPage() {
  return (
    <section className="container-portal py-8 sm:py-12">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Report a Job' }]} />
      <Suspense fallback={<div className="text-center text-sm text-muted py-8">Loading form...</div>}>
        <ReportJobFormInner />
      </Suspense>
    </section>
  );
}
