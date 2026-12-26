'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, Circle, Eye, EyeOff, UserPlus } from 'lucide-react';
import { Button, Input } from '@/components/ui/primitives';
import { useAuth } from '@/components/providers/AuthProvider';
import { apiFetch } from '@/lib/api';
import type { UserDTO } from '@/lib/types';

interface FieldErrors {
  displayName?: string;
  email?: string;
  password?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getPasswordChecks(password: string) {
  return [
    {
      key: 'minLength',
      label: 'At least 8 characters',
      met: password.length >= 8,
    },
    {
      key: 'letter',
      label: 'At least one letter (A–Z or a–z)',
      met: /[A-Za-z]/.test(password),
    },
    {
      key: 'number',
      label: 'At least one number (0–9)',
      met: /[0-9]/.test(password),
    },
    {
      key: 'maxLength',
      label: '128 characters or fewer',
      met: password.length <= 128,
      onlyShowWhenExceeded: true,
    },
  ];
}

function validateFields(values: {
  displayName: string;
  email: string;
  password: string;
}): FieldErrors {
  const errors: FieldErrors = {};
  const trimmedName = values.displayName.trim();
  const trimmedEmail = values.email.trim();

  if (!trimmedName) {
    errors.displayName = 'Full name is required.';
  } else if (trimmedName.length < 2) {
    errors.displayName = 'Full name must be at least 2 characters.';
  } else if (trimmedName.length > 80) {
    errors.displayName = 'Full name must be 80 characters or fewer.';
  }

  if (!trimmedEmail) {
    errors.email = 'Email address is required.';
  } else if (trimmedEmail.length > 160) {
    errors.email = 'Email address must be 160 characters or fewer.';
  } else if (!EMAIL_REGEX.test(trimmedEmail)) {
    errors.email = 'Enter a valid email address.';
  }

  const passwordIssues: string[] = [];
  if (!values.password) {
    errors.password = 'Password is required.';
  } else {
    if (values.password.length < 8) passwordIssues.push('at least 8 characters');
    if (values.password.length > 128) passwordIssues.push('128 characters or fewer');
    if (!/[A-Za-z]/.test(values.password)) passwordIssues.push('at least one letter');
    if (!/[0-9]/.test(values.password)) passwordIssues.push('at least one number');
    if (passwordIssues.length > 0) {
      errors.password = `Password must contain ${passwordIssues.join(', ')}.`;
    }
  }

  return errors;
}

function firstError(details: unknown, field: keyof FieldErrors): string | undefined {
  if (!details || typeof details !== 'object') return undefined;
  const val = (details as Record<string, unknown>)[field];
  if (Array.isArray(val) && typeof val[0] === 'string' && val[0].trim()) {
    return val.filter((v): v is string => typeof v === 'string' && v.trim().length > 0).join(' ');
  }
  return undefined;
}

export default function RegisterPage() {
  const router = useRouter();
  const { setUserFromAuth } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  const passwordChecks = useMemo(() => getPasswordChecks(password), [password]);
  const showChecklist = passwordFocused || password.length > 0 || Boolean(fieldErrors.password);

  const updateField = (field: keyof FieldErrors, value: string) => {
    if (field === 'displayName') setDisplayName(value);
    if (field === 'email') setEmail(value);
    if (field === 'password') setPassword(value);

    setFormError('');
    if (submitted || fieldErrors[field]) {
      const nextValues = {
        displayName: field === 'displayName' ? value : displayName,
        email: field === 'email' ? value : email,
        password: field === 'password' ? value : password,
      };
      const nextErrors = validateFields(nextValues);
      setFieldErrors((prev) => ({
        ...prev,
        [field]: nextErrors[field],
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setFormError('');

    const clientErrors = validateFields({ displayName, email, password });
    setFieldErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) {
      return;
    }

    setLoading(true);
    const res = await apiFetch<{ user: UserDTO; csrfToken?: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        displayName: displayName.trim(),
        email: email.trim(),
        password,
      }),
    });
    setLoading(false);

    if (!res.ok || !res.data?.user) {
      if (res.status === 409 || res.error?.code === 'CONFLICT') {
        setFieldErrors((prev) => ({
          ...prev,
          email: res.error?.message || 'An account with this email already exists.',
        }));
        return;
      }

      const backendFieldErrors: FieldErrors = {
        displayName: firstError(res.error?.details, 'displayName'),
        email: firstError(res.error?.details, 'email'),
        password: firstError(res.error?.details, 'password'),
      };
      const hasFieldErrors = Boolean(
        backendFieldErrors.displayName || backendFieldErrors.email || backendFieldErrors.password
      );

      if (hasFieldErrors) {
        setFieldErrors(backendFieldErrors);
        return;
      }

      setFormError(res.error?.message || 'Unable to create account. Please check your details.');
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
            <UserPlus className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-navy">Create an optional account</h1>
          <p className="mt-1 text-sm text-muted">
            Bookmark jobs and study resources without ever paying or uploading a resume.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          {formError && (
            <div
              role="alert"
              className="rounded-[8px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-danger"
            >
              {formError}
            </div>
          )}

          <Input
            label="Full Name"
            type="text"
            autoComplete="name"
            required
            maxLength={80}
            value={displayName}
            onChange={(e) => updateField('displayName', e.target.value)}
            placeholder="Your name"
            error={fieldErrors.displayName}
          />

          <Input
            label="Email"
            type="email"
            autoComplete="email"
            required
            maxLength={160}
            value={email}
            onChange={(e) => updateField('email', e.target.value)}
            placeholder="you@example.com"
            error={fieldErrors.email}
          />

          <div className="w-full">
            <label
              htmlFor="register-password"
              className="mb-1.5 block text-sm font-medium text-navy"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="register-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                aria-invalid={fieldErrors.password ? true : undefined}
                aria-describedby="password-requirements"
                value={password}
                onFocus={() => setPasswordFocused(true)}
                onBlur={() => setPasswordFocused(false)}
                onChange={(e) => updateField('password', e.target.value)}
                placeholder="Create a strong password"
                className={`min-h-[44px] w-full rounded-[8px] border bg-surface pl-3.5 pr-11 py-2 text-sm text-navy placeholder:text-slate-400 transition-colors ${
                  fieldErrors.password
                    ? 'border-danger focus:outline-danger'
                    : 'border-border focus:border-primary'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-muted hover:bg-slate-100 hover:text-navy cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {fieldErrors.password && (
              <p className="mt-1 text-xs font-medium text-danger">{fieldErrors.password}</p>
            )}

            {showChecklist && (
              <ul
                id="password-requirements"
                aria-live="polite"
                className="mt-2.5 space-y-1.5 rounded-[8px] border border-border bg-canvas px-3 py-2.5"
              >
                {passwordChecks
                  .filter((rule) => !rule.onlyShowWhenExceeded || !rule.met)
                  .map((rule) => (
                    <li
                      key={rule.key}
                      className={`flex items-center gap-2 text-xs font-medium transition-colors ${
                        rule.met
                          ? 'text-success'
                          : submitted || rule.onlyShowWhenExceeded
                            ? 'text-danger'
                            : 'text-muted'
                      }`}
                    >
                      {rule.met ? (
                        <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <Circle className="h-3 w-3 shrink-0" aria-hidden="true" />
                      )}
                      <span>{rule.label}</span>
                    </li>
                  ))}
              </ul>
            )}
          </div>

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
