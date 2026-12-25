import type { JobCompensation, JobExperience } from './types';

export function formatDateIST(input: string | Date | null | undefined): string {
  if (!input) return 'Not disclosed';
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return 'Not disclosed';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatRelativeDate(input: string | Date | null | undefined): string {
  if (!input) return '';
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return '';
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDateIST(date);
}

export function formatCompensation(comp: JobCompensation | undefined): string {
  if (!comp || !comp.disclosed) return 'Not disclosed';
  if (comp.displayText?.trim()) return comp.displayText.trim();

  const fmtNum = (n: number) => {
    if (comp.currency === 'INR' && comp.frequency === 'YEARLY' && n >= 100000) {
      const lpa = n / 100000;
      return `₹${Number.isInteger(lpa) ? lpa : lpa.toFixed(1)} LPA`;
    }
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: comp.currency || 'INR',
      maximumFractionDigits: 0,
    }).format(n);
  };

  const suffix = comp.frequency === 'MONTHLY' ? '/month' : comp.frequency === 'YEARLY' && (!comp.min || comp.min < 100000) ? '/year' : '';

  if (comp.min != null && comp.max != null) {
    if (comp.min === comp.max) return `${fmtNum(comp.min)}${suffix}`;
    return `${fmtNum(comp.min)} – ${fmtNum(comp.max)}${suffix}`;
  }
  if (comp.min != null) return `From ${fmtNum(comp.min)}${suffix}`;
  if (comp.max != null) return `Up to ${fmtNum(comp.max)}${suffix}`;
  return 'Disclosed on official portal';
}

export function formatExperience(exp: JobExperience | undefined): string {
  if (!exp || !exp.disclosed) return 'Not disclosed';
  const min = exp.minYears;
  const max = exp.maxYears;
  if (min === 0 && (max === 0 || max == null)) return 'Fresher (0 yrs)';
  if (min != null && max != null) return `${min}–${max} yrs`;
  if (min != null) return `${min}+ yrs`;
  if (max != null) return `Up to ${max} yrs`;
  return 'Not disclosed';
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getCompanyInitials(name: string): string {
  const words = (name || 'CO')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function formatDeadlineLabel(
  mode: string,
  deadlineAt: string | null,
  daysUntilDeadline: number | null
): string {
  if (mode === 'OPEN_UNTIL_FILLED') return 'Open until filled';
  if (mode === 'NOT_DISCLOSED' || !deadlineAt) return 'Not disclosed';
  const formatted = formatDateIST(deadlineAt);
  if (daysUntilDeadline === 0) return `${formatted} (Today)`;
  if (daysUntilDeadline === 1) return `${formatted} (Tomorrow)`;
  return formatted;
}

/**
 * Adds Cloudinary delivery optimizations (f_auto, q_auto, c_limit, w_N)
 * to standard res.cloudinary.com image upload URLs. Leaves all other URLs untouched.
 */
export function optimizeCloudinaryImageUrl(url: string | undefined | null, width = 800): string {
  if (!url) return '';
  if (!url.includes('res.cloudinary.com/') || !url.includes('/image/upload/')) return url;
  if (url.includes('/f_auto') || url.includes('/q_auto')) return url;
  return url.replace('/image/upload/', `/image/upload/f_auto,q_auto,c_limit,w_${width}/`);
}
