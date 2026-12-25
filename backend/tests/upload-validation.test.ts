import { describe, expect, it } from 'vitest';
import { detectAllowedFileType } from '../src/middleware/upload.js';

describe('magic-byte upload validation', () => {
  it('accepts valid JPEG, PNG, WebP, and PDF headers', () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
    const webp = Buffer.from('RIFF\x24\x00\x00\x00WEBPVP8 ', 'binary');
    const pdf = Buffer.from('%PDF-1.7\n1 0 obj', 'ascii');

    expect(detectAllowedFileType(jpeg)?.mimeType).toBe('image/jpeg');
    expect(detectAllowedFileType(png)?.mimeType).toBe('image/png');
    expect(detectAllowedFileType(webp)?.mimeType).toBe('image/webp');
    expect(detectAllowedFileType(pdf)?.mimeType).toBe('application/pdf');
  });

  it('rejects SVG, HTML, and spoofed files', () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    const html = Buffer.from('<!DOCTYPE html><html><body>x</body></html>');
    const exe = Buffer.from('MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00', 'binary');

    expect(detectAllowedFileType(svg)).toBeNull();
    expect(detectAllowedFileType(html)).toBeNull();
    expect(detectAllowedFileType(exe)).toBeNull();
  });
});
