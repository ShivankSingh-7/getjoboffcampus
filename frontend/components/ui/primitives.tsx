import React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Inbox,
  X,
  XCircle,
} from 'lucide-react';
import type { EditorialState, JobLifecycleStatus, PaginationMeta } from '@/lib/types';
import { getCompanyInitials, optimizeCloudinaryImageUrl } from '@/lib/format';

export function cn(...classes: Array<string | undefined | null | false>): string {
  return classes.filter(Boolean).join(' ');
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'accent' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', loading, disabled, children, ...props }, ref) => {
    const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
      primary: 'bg-primary text-white hover:bg-primary-hover shadow-xs',
      accent: 'bg-accent text-white hover:bg-accent-hover shadow-xs',
      secondary: 'bg-primary-soft text-primary hover:bg-blue-100',
      outline: 'border border-border bg-surface text-navy hover:bg-slate-50',
      ghost: 'bg-transparent text-muted hover:bg-slate-100 hover:text-navy',
      danger: 'bg-danger text-white hover:bg-red-800',
    };
    const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
      sm: 'min-h-[36px] px-3 text-sm rounded-[8px]',
      md: 'min-h-[44px] px-4 text-sm font-semibold rounded-[8px]',
      lg: 'min-h-[48px] px-6 text-base font-semibold rounded-[8px]',
    };

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(
          'inline-flex items-center justify-center gap-2 font-medium transition-colors disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      >
        {loading && (
          <span
            className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
            aria-hidden="true"
          />
        )}
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, id, className, ...props }, ref) => {
    const inputId = id || (label ? label.toLowerCase().replace(/[^a-z0-9]+/g, '-') : undefined);
    return (
      <div className="w-full">
        {label && (
          <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-navy">
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          className={cn(
            'min-h-[44px] w-full rounded-[8px] border bg-surface px-3.5 py-2 text-sm text-navy placeholder:text-slate-400 transition-colors',
            error ? 'border-danger focus:outline-danger' : 'border-border focus:border-primary',
            className
          )}
          {...props}
        />
        {hint && !error && <p className="mt-1 text-xs text-muted">{hint}</p>}
        {error && <p className="mt-1 text-xs font-medium text-danger">{error}</p>}
      </div>
    );
  }
);
Input.displayName = 'Input';

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, hint, id, className, ...props }, ref) => {
    const fieldId = id || (label ? label.toLowerCase().replace(/[^a-z0-9]+/g, '-') : undefined);
    return (
      <div className="w-full">
        {label && (
          <label htmlFor={fieldId} className="mb-1.5 block text-sm font-medium text-navy">
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={fieldId}
          aria-invalid={error ? true : undefined}
          className={cn(
            'w-full rounded-[8px] border bg-surface px-3.5 py-2.5 text-sm text-navy placeholder:text-slate-400 transition-colors leading-relaxed',
            error ? 'border-danger' : 'border-border focus:border-primary',
            className
          )}
          {...props}
        />
        {hint && !error && <p className="mt-1 text-xs text-muted">{hint}</p>}
        {error && <p className="mt-1 text-xs font-medium text-danger">{error}</p>}
      </div>
    );
  }
);
Textarea.displayName = 'Textarea';

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options: Array<{ value: string; label: string }>;
  placeholder?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, options, placeholder, id, className, ...props }, ref) => {
    const fieldId = id || (label ? label.toLowerCase().replace(/[^a-z0-9]+/g, '-') : undefined);
    return (
      <div className="w-full">
        {label && (
          <label htmlFor={fieldId} className="mb-1.5 block text-sm font-medium text-navy">
            {label}
          </label>
        )}
        <select
          ref={ref}
          id={fieldId}
          aria-invalid={error ? true : undefined}
          className={cn(
            'min-h-[44px] w-full rounded-[8px] border bg-surface px-3 py-2 text-sm text-navy transition-colors',
            error ? 'border-danger' : 'border-border focus:border-primary',
            className
          )}
          {...props}
        >
          {placeholder && <option value="">{placeholder}</option>}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        {error && <p className="mt-1 text-xs font-medium text-danger">{error}</p>}
      </div>
    );
  }
);
Select.displayName = 'Select';

export function StatusPill({
  status,
  className,
}: {
  status: JobLifecycleStatus | EditorialState;
  className?: string;
}) {
  const map: Record<string, { label: string; classes: string; Icon: React.ElementType }> = {
    ACTIVE: {
      label: 'Active',
      classes: 'bg-green-50 text-success border-green-200',
      Icon: CheckCircle2,
    },
    CLOSING_SOON: {
      label: 'Closing Soon',
      classes: 'bg-amber-50 text-warning border-amber-200',
      Icon: AlertTriangle,
    },
    EXPIRED: {
      label: 'Expired',
      classes: 'bg-red-50 text-danger border-red-200',
      Icon: XCircle,
    },
    ARCHIVED: {
      label: 'Archived',
      classes: 'bg-slate-100 text-archived border-slate-200',
      Icon: Archive,
    },
    PUBLISHED: {
      label: 'Published',
      classes: 'bg-green-50 text-success border-green-200',
      Icon: CheckCircle2,
    },
    DRAFT: {
      label: 'Draft',
      classes: 'bg-slate-100 text-slate-700 border-slate-200',
      Icon: Clock,
    },
    SCHEDULED: {
      label: 'Scheduled',
      classes: 'bg-primary-soft text-primary border-blue-200',
      Icon: Clock,
    },
    WITHDRAWN: {
      label: 'Withdrawn',
      classes: 'bg-red-50 text-danger border-red-200',
      Icon: XCircle,
    },
  };

  const entry = map[status] ?? map.ACTIVE;
  const Icon = entry.Icon;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        entry.classes,
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{entry.label}</span>
    </span>
  );
}

export function CompanyAvatar({
  name,
  logoUrl,
  size = 'md',
}: {
  name: string;
  logoUrl?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dims =
    size === 'lg'
      ? 'h-14 w-14 text-lg rounded-[12px]'
      : size === 'sm'
        ? 'h-9 w-9 text-xs rounded-[8px]'
        : 'h-11 w-11 text-sm rounded-[10px]';

  if (logoUrl) {
    const px = size === 'lg' ? 112 : size === 'sm' ? 72 : 88;
    return (
      <img
        src={optimizeCloudinaryImageUrl(logoUrl, px)}
        alt={`${name} logo`}
        width={size === 'lg' ? 56 : size === 'sm' ? 36 : 44}
        height={size === 'lg' ? 56 : size === 'sm' ? 36 : 44}
        className={cn(dims, 'shrink-0 border border-border bg-white object-contain p-1')}
        loading="lazy"
        decoding="async"
      />
    );
  }

  return (
    <div
      className={cn(
        dims,
        'flex shrink-0 items-center justify-center border border-blue-100 bg-primary-soft font-heading font-bold text-primary select-none'
      )}
      aria-hidden="true"
    >
      {getCompanyInitials(name)}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[12px] border border-dashed border-border bg-surface px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-muted">
        <Inbox className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="text-lg font-semibold text-navy">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-muted">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="rounded-[12px] border border-border bg-surface p-5 animate-pulse">
      <div className="flex items-start gap-3">
        <div className="h-11 w-11 rounded-[10px] bg-slate-200" />
        <div className="flex-1 space-y-2">
          <div className="h-4 w-32 rounded bg-slate-200" />
          <div className="h-5 w-3/4 rounded bg-slate-200" />
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <div className="h-6 w-24 rounded-full bg-slate-100" />
        <div className="h-6 w-20 rounded-full bg-slate-100" />
        <div className="h-6 w-28 rounded-full bg-slate-100" />
      </div>
    </div>
  );
}

export function Pagination({
  pagination,
  basePath,
  searchParams,
}: {
  pagination: PaginationMeta;
  basePath: string;
  searchParams: Record<string, string | undefined>;
}) {
  if (pagination.totalPages <= 1) return null;

  const buildHref = (page: number) => {
    const params = new URLSearchParams();
    Object.entries(searchParams).forEach(([k, v]) => {
      if (v && k !== 'page') params.set(k, v);
    });
    if (page > 1) params.set('page', String(page));
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  const pages: number[] = [];
  const start = Math.max(1, pagination.page - 2);
  const end = Math.min(pagination.totalPages, pagination.page + 2);
  for (let i = start; i <= end; i++) pages.push(i);

  return (
    <nav aria-label="Pagination" className="mt-8 flex items-center justify-center gap-1.5">
      {pagination.hasPrev ? (
        <Link
          href={buildHref(pagination.page - 1)}
          className="inline-flex min-h-[40px] items-center gap-1 rounded-[8px] border border-border bg-surface px-3 text-sm font-medium text-navy hover:bg-slate-50"
        >
          <ChevronLeft className="h-4 w-4" /> Prev
        </Link>
      ) : (
        <span className="inline-flex min-h-[40px] items-center gap-1 rounded-[8px] border border-border bg-slate-50 px-3 text-sm text-slate-400">
          <ChevronLeft className="h-4 w-4" /> Prev
        </span>
      )}

      {pages.map((p) => (
        <Link
          key={p}
          href={buildHref(p)}
          aria-current={p === pagination.page ? 'page' : undefined}
          className={cn(
            'inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[8px] px-3 text-sm font-medium transition-colors',
            p === pagination.page
              ? 'bg-primary text-white'
              : 'border border-border bg-surface text-navy hover:bg-slate-50'
          )}
        >
          {p}
        </Link>
      ))}

      {pagination.hasNext ? (
        <Link
          href={buildHref(pagination.page + 1)}
          className="inline-flex min-h-[40px] items-center gap-1 rounded-[8px] border border-border bg-surface px-3 text-sm font-medium text-navy hover:bg-slate-50"
        >
          Next <ChevronRight className="h-4 w-4" />
        </Link>
      ) : (
        <span className="inline-flex min-h-[40px] items-center gap-1 rounded-[8px] border border-border bg-slate-50 px-3 text-sm text-slate-400">
          Next <ChevronRight className="h-4 w-4" />
        </span>
      )}
    </nav>
  );
}

export function MultiTagInput({
  label,
  values,
  onChange,
  placeholder = 'Type and press Enter',
  suggestions = [],
  hint,
}: {
  label: string;
  values: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  suggestions?: string[];
  hint?: string;
}) {
  const [draft, setDraft] = React.useState('');

  const addTag = (raw: string) => {
    const cleaned = raw.trim();
    if (!cleaned) return;
    if (values.some((v) => v.toLowerCase() === cleaned.toLowerCase())) {
      setDraft('');
      return;
    }
    onChange([...values, cleaned]);
    setDraft('');
  };

  return (
    <div className="w-full">
      <label className="mb-1.5 block text-sm font-medium text-navy">{label}</label>
      <div className="flex min-h-[44px] flex-wrap items-center gap-1.5 rounded-[8px] border border-border bg-surface px-2.5 py-1.5 focus-within:border-primary">
        {values.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2.5 py-1 text-xs font-medium text-primary"
          >
            {tag}
            <button
              type="button"
              onClick={() => onChange(values.filter((v) => v !== tag))}
              className="rounded-full p-0.5 hover:bg-blue-200 cursor-pointer"
              aria-label={`Remove ${tag}`}
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault();
              addTag(draft);
            } else if (e.key === 'Backspace' && !draft && values.length > 0) {
              onChange(values.slice(0, -1));
            }
          }}
          onBlur={() => {
            if (draft.trim()) addTag(draft);
          }}
          placeholder={placeholder}
          className="min-w-[140px] flex-1 bg-transparent py-1 text-sm text-navy outline-none placeholder:text-slate-400"
        />
      </div>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
      {suggestions.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {suggestions
            .filter((s) => !values.some((v) => v.toLowerCase() === s.toLowerCase()))
            .slice(0, 8)
            .map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => addTag(s)}
                className="rounded-full border border-border bg-canvas px-2.5 py-0.5 text-xs text-muted hover:border-primary hover:text-primary cursor-pointer"
              >
                + {s}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
