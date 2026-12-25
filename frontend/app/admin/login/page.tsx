'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { Button, Input } from '@/components/ui/primitives';
import { useAuth } from '@/components/providers/AuthProvider';
import { apiFetch } from '@/lib/api';
import type { UserDTO } from '@/lib/types';

export default function AdminLoginPage() {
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
      setError(res.error?.message || 'Invalid credentials.');
      return;
    }

    if (res.data.user.role !== 'ADMIN' && res.data.user.role !== 'OWNER') {
      setError('This account does not have editorial admin access.');
      return;
    }

    setUserFromAuth(res.data.user, res.data.csrfToken);
    router.push('/admin');
  };

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-md rounded-[12px] border border-border bg-surface p-6 sm:p-8 shadow-sm">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[12px] bg-navy text-white">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-navy">Editorial Admin Sign In</h1>
          <p className="mt-1 text-sm text-muted">
            Authorized three-member editorial team only.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && (
            <div className="rounded-[8px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-danger">
              {error}
            </div>
          )}
          <Input
            label="Admin Email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            label="Password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Button type="submit" loading={loading} className="w-full">
            Sign In to Admin
          </Button>
        </form>
      </div>
    </div>
  );
}
