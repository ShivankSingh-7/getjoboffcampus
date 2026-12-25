import sanitizeHtml from 'sanitize-html';
import { marked } from 'marked';

marked.setOptions({
  breaks: true,
  gfm: true,
});

const ALLOWED_TAGS = [
  'h2',
  'h3',
  'h4',
  'p',
  'br',
  'hr',
  'ul',
  'ol',
  'li',
  'strong',
  'b',
  'em',
  'i',
  'u',
  'code',
  'pre',
  'blockquote',
  'a',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'img',
];

const SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ALLOWED_TAGS,
  allowedAttributes: {
    a: ['href', 'title', 'target', 'rel'],
    img: ['src', 'alt', 'title', 'width', 'height', 'loading'],
    code: ['class'],
    pre: ['class'],
    th: ['align'],
    td: ['align'],
  },
  allowedSchemes: ['https', 'http', 'mailto'],
  allowedSchemesByTag: {
    img: ['https', 'http'],
    a: ['https', 'http', 'mailto'],
  },
  allowProtocolRelative: false,
  transformTags: {
    a: (_tagName, attribs) => {
      const href = attribs.href ?? '';
      const isExternal = /^https?:\/\//i.test(href);
      return {
        tagName: 'a',
        attribs: {
          ...attribs,
          ...(isExternal ? { target: '_blank', rel: 'noopener noreferrer nofollow' } : {}),
        },
      };
    },
    img: (_tagName, attribs) => ({
      tagName: 'img',
      attribs: {
        ...attribs,
        loading: 'lazy',
        alt: attribs.alt ?? '',
      },
    }),
    // Downgrade h1 inside body content to h2 to preserve single page H1
    h1: () => ({ tagName: 'h2', attribs: {} }),
  },
  disallowedTagsMode: 'discard',
};

/**
 * Sanitizes HTML using a strict allowlist (no scripts, iframes, style attrs, or event handlers).
 */
export function sanitizeRichHtml(input: string | undefined | null): string {
  if (!input) return '';
  return sanitizeHtml(input, SANITIZE_OPTIONS).trim();
}

/**
 * Converts Markdown (or mixed safe HTML) into strictly sanitized HTML.
 */
export function renderMarkdownToSafeHtml(input: string | undefined | null): string {
  if (!input || !input.trim()) return '';
  const rawHtml = marked.parse(input, { async: false }) as string;
  return sanitizeRichHtml(rawHtml);
}

/**
 * Strips all HTML tags to produce plain text (for excerpts, SEO descriptions, JSON-LD).
 */
export function stripHtmlToText(input: string | undefined | null, maxLength = 300): string {
  if (!input) return '';
  const stripped = sanitizeHtml(input, { allowedTags: [], allowedAttributes: {} })
    .replace(/\s+/g, ' ')
    .trim();
  if (stripped.length <= maxLength) return stripped;
  return `${stripped.slice(0, maxLength - 1).trimEnd()}…`;
}

/**
 * Validates that a URL uses HTTPS (strictly required for Apply Now targets)
 * and has no embedded credentials or private/loopback hosts.
 */
export function isSafeHttpsUrl(rawUrl: string, allowLocalhostInDev = false): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;

  const host = parsed.hostname.toLowerCase();
  if (!host || !host.includes('.')) {
    if (allowLocalhostInDev && (host === 'localhost' || host === '127.0.0.1')) return true;
    return false;
  }

  // Block private IP ranges and metadata endpoints
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    host === '::1'
  ) {
    return allowLocalhostInDev && (host === 'localhost' || host === '127.0.0.1');
  }

  return true;
}

/**
 * Validates standard public external URLs (http or https, no javascript:/data:).
 */
export function isSafeHttpOrHttpsUrl(rawUrl: string): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
  if (parsed.username || parsed.password) return false;
  return Boolean(parsed.hostname);
}

/**
 * Canonicalizes an apply URL for duplicate detection (strips tracking UTM params, trailing slash, hash).
 */
export function canonicalizeUrlForCompare(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    parsed.hash = '';
    const dropParams = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'ref', 'fbclid', 'gclid'];
    for (const p of dropParams) {
      parsed.searchParams.delete(p);
    }
    parsed.searchParams.sort();
    const path = parsed.pathname.replace(/\/+$/, '') || '/';
    return `${parsed.protocol}//${parsed.hostname.toLowerCase()}${path}${parsed.search}`;
  } catch {
    return rawUrl.trim().toLowerCase();
  }
}

/**
 * Sanitizes UTM/referral strings so analytics never stores secrets or full arbitrary URLs.
 */
export function sanitizeReferralSource(value: string | undefined | null): string | undefined {
  if (!value) return undefined;
  const cleaned = value.trim().toLowerCase();
  if (!cleaned) return undefined;

  // If it looks like a URL, keep only hostname
  if (cleaned.startsWith('http://') || cleaned.startsWith('https://')) {
    try {
      const host = new URL(cleaned).hostname.toLowerCase().replace(/^www\./, '');
      return host.slice(0, 64);
    } catch {
      return undefined;
    }
  }
  return cleaned.replace(/[^a-z0-9._-]/g, '').slice(0, 48) || undefined;
}
