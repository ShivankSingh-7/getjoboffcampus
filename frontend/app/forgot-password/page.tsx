'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Button, Input } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const res = await apiFetch<{ message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
    setLoading(false);
    setMessage(
      res.data?.message ||
        'Automated password reset emails are not configured yet. Please contact the editorial team.'
    );
  };

  return (
    <section className="container-portal py-12 sm:py-16">
      <div className="mx-auto max-w-md rounded-[12px] border border-border bg-surface p-6 sm:p-8 shadow-xs">
        <h1 className="text-2xl font-extrabold text-navy">Reset Password</h1>
        <p className="mt-1 text-sm text-muted">
          Enter the email linked to your account.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {message && (
            <div className="rounded-[8px] border border-blue-200 bg-primary-soft px-3.5 py-3 text-sm text-navy">
              {message}
            </div>
          )}
          <Input
            label="Email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
          <Button type="submit" loading={loading} className="w-full">
            Continue
          </Button>
        </form>

        <p className="mt-5 text-center text-sm text-muted">
          <Link href="/login" className="font-semibold text-primary hover:underline">
            Back to Log In
          </Link>
        </p>
      </div>
    </section>
  );
}
