'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { UserPlus } from 'lucide-react';
import { Button, Input } from '@/components/ui/primitives';
import { useAuth } from '@/components/providers/AuthProvider';
import { apiFetch } from '@/lib/api';
import type { UserDTO } from '@/lib/types';

export default function RegisterPage() {
  const router = useRouter();
  const { setUserFromAuth } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await apiFetch<{ user: UserDTO; csrfToken?: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ displayName, email, password }),
    });
    setLoading(false);

    if (!res.ok || !res.data?.user) {
      setError(res.error?.message || 'Unable to create account. Please check your details.');
      return;
    }

    setUserFromAuth(res.data.user, res.data.csrfToken);
    router.push('/account');
  };

  return (
    <section className="container-portal py-12 sm:py-16">
      <div className="mx-auto max-w-md rounded-[12px] border border-border bg-surface p-6 sm:p-8 shadow-xs">
        <div className="text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-[10px] bg-primary text-white">
            <UserPlus className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-navy">Create an optional account</h1>
          <p className="mt-1 text-sm text-muted">
            Bookmark jobs and study resources without ever paying or uploading a resume.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && (
            <div className="rounded-[8px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-danger">
              {error}
            </div>
          )}
          <Input
            label="Full Name"
            type="text"
            autoComplete="name"
            required
            minLength={2}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Your name"
          />
          <Input
            label="Email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
          <Input
            label="Password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            hint="At least 8 characters, including a letter and a number."
          />
          <Button type="submit" loading={loading} className="w-full">
            Create Account
          </Button>
        </form>

        <p className="mt-5 text-center text-sm text-muted">
          Already have an account?{' '}
          <Link href="/login" className="font-semibold text-primary hover:underline">
            Log In
          </Link>
        </p>
      </div>
    </section>
  );
}
