import { describe, expect, it } from 'vitest';
import {
  canonicalizeUrlForCompare,
  isSafeHttpOrHttpsUrl,
  isSafeHttpsUrl,
  renderMarkdownToSafeHtml,
  sanitizeReferralSource,
  sanitizeRichHtml,
} from '../src/services/sanitize.js';

describe('sanitization and URL safety', () => {
  it('strips script tags, iframes, and inline event handlers', () => {
    const dirty =
      '<p>Hello</p><script>alert(1)</script><iframe src="https://evil.test"></iframe><img src="https://cdn.example/a.png" onerror="alert(2)" alt="pic" />';
    const clean = sanitizeRichHtml(dirty);
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('<iframe');
    expect(clean).not.toContain('onerror');
    expect(clean).toContain('<p>Hello</p>');
    expect(clean).toContain('alt="pic"');
  });

  it('blocks javascript: and data: protocols in links', () => {
    const dirty = '<a href="javascript:alert(1)">Bad</a><a href="https://example.com">Good</a>';
    const clean = sanitizeRichHtml(dirty);
    expect(clean).not.toContain('javascript:');
    expect(clean).toContain('rel="noopener noreferrer nofollow"');
    expect(clean).toContain('https://example.com');
  });

  it('downgrades H1 inside rich markdown to H2 to preserve page H1', () => {
    const html = renderMarkdownToSafeHtml('# Heading\n\nParagraph text.');
    expect(html).not.toContain('<h1');
    expect(html).toContain('<h2>Heading</h2>');
  });

  it('validates official apply HTTPS URLs and blocks SSRF/private targets', () => {
    expect(isSafeHttpsUrl('https://careers.microsoft.com/us/en/job/123')).toBe(true);
    expect(isSafeHttpsUrl('http://careers.microsoft.com/job')).toBe(false);
    expect(isSafeHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpsUrl('https://user:pass@example.com/job')).toBe(false);
    expect(isSafeHttpsUrl('https://localhost:3000/admin')).toBe(false);
    expect(isSafeHttpsUrl('https://127.0.0.1/secret')).toBe(false);
    expect(isSafeHttpsUrl('https://169.254.169.254/latest/meta-data')).toBe(false);
    expect(isSafeHttpsUrl('https://192.168.1.10/internal')).toBe(false);
  });

  it('canonicalizes URLs ignoring tracking parameters and trailing slashes', () => {
    const a = canonicalizeUrlForCompare(
      'https://jobs.example.com/role/123/?utm_source=instagram&fbclid=xyz#apply'
    );
    const b = canonicalizeUrlForCompare('https://jobs.example.com/role/123');
    expect(a).toBe(b);
  });

  it('sanitizes referral sources to hostname or token without leaking full URL paths/secrets', () => {
    expect(sanitizeReferralSource('https://www.instagram.com/reel/abc?token=secret')).toBe('instagram.com');
    expect(sanitizeReferralSource('WhatsApp_Channel')).toBe('whatsapp_channel');
    expect(isSafeHttpOrHttpsUrl('ftp://example.com')).toBe(false);
  });
});
