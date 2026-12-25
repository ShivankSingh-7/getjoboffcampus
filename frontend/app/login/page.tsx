'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Briefcase } from 'lucide-react';
import { Button, Input } from '@/components/ui/primitives';
import { useAuth } from '@/components/providers/AuthProvider';
import { apiFetch } from '@/lib/api';
import type { UserDTO } from '@/lib/types';

export default function LoginPage() {
  const router = useRouter();
  const { setUserFromAuth } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await apiFetch<{ user: UserDTO; csrfToken?: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setLoading(false);

    if (!res.ok || !res.data?.user) {
      setError(res.error?.message || 'Invalid email or password.');
      return;
    }

    setUserFromAuth(res.data.user, res.data.csrfToken);
    if (res.data.user.role === 'ADMIN' || res.data.user.role === 'OWNER') {
      router.push('/admin');
    } else {
      router.push('/account');
    }
  };

  return (
    <section className="container-portal py-12 sm:py-16">
      <div className="mx-auto max-w-md rounded-[12px] border border-border bg-surface p-6 sm:p-8 shadow-xs">
        <div className="text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-[10px] bg-primary text-white">
            <Briefcase className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-navy">Log in to your account</h1>
          <p className="mt-1 text-sm text-muted">
            Accounts are optional — save jobs, study notes, and preferences.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && (
            <div className="rounded-[8px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-danger">
              {error}
            </div>
          )}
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
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <div className="flex justify-end">
            <Link href="/forgot-password" className="text-xs font-medium text-primary hover:underline">
              Forgot password?
            </Link>
          </div>
          <Button type="submit" loading={loading} className="w-full">
            Log In
          </Button>
        </form>

        <p className="mt-5 text-center text-sm text-muted">
          Don&apos;t have an account?{' '}
          <Link href="/register" className="font-semibold text-primary hover:underline">
            Sign Up
          </Link>
        </p>
      </div>
    </section>
  );
}
