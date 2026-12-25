import crypto from 'node:crypto';

const SHORT_ID_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

export function slugify(input: string, maxLength = 72): string {
  const cleaned = input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/\+/g, ' plus ')
    .replace(/#/g, ' sharp ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');

  if (!cleaned) return 'item';
  if (cleaned.length <= maxLength) return cleaned;
  const sliced = cleaned.slice(0, maxLength);
  const lastDash = sliced.lastIndexOf('-');
  return lastDash > 20 ? sliced.slice(0, lastDash) : sliced;
}

export function generateShortId(length = 6): string {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += SHORT_ID_ALPHABET[bytes[i] % SHORT_ID_ALPHABET.length];
  }
  return out;
}

/**
 * Builds a permanent human-readable job slug with a short collision-resistant suffix,
 * e.g. "microsoft-software-engineer-2026-a1b2c3".
 */
export function buildJobSlug(companyName: string, title: string, year?: number): string {
  const base = slugify(`${companyName} ${title}${year ? ` ${year}` : ''}`, 64);
  return `${base}-${generateShortId(6)}`;
}

/**
 * Builds a resource slug, appending a short ID only if a collision occurs.
 */
export function buildResourceSlug(title: string, suffix?: string): string {
  const base = slugify(title, 72);
  return suffix ? `${base}-${suffix}` : base;
}

export function normalizeText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function normalizeTag(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9.+#/\s-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeTags(tags: string[] | undefined): string[] {
  if (!tags || !Array.isArray(tags)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of tags) {
    const norm = normalizeTag(raw);
    if (norm && !seen.has(norm)) {
      seen.add(norm);
      result.push(norm);
    }
  }
  return result;
}

export function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
