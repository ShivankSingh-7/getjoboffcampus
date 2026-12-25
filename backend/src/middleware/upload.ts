import multer from 'multer';
import { env } from '../config/env.js';
import { BadRequestError } from '../utils/errors.js';

export interface DetectedFileType {
  kind: 'image' | 'pdf';
  mimeType: string;
  extension: string;
}

/**
 * Inspects file magic bytes (never trusts client Content-Type or filename extension).
 * Allows only JPEG, PNG, WebP, and PDF. Explicitly rejects SVG, HTML, executables, etc.
 */
export function detectAllowedFileType(buffer: Buffer): DetectedFileType | null {
  if (!buffer || buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { kind: 'image', mimeType: 'image/jpeg', extension: 'jpg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { kind: 'image', mimeType: 'image/png', extension: 'png' };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { kind: 'image', mimeType: 'image/webp', extension: 'webp' };
  }

  // PDF: %PDF-
  if (buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return { kind: 'pdf', mimeType: 'application/pdf', extension: 'pdf' };
  }

  return null;
}

export const memoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: Math.ceil(Math.max(env.MAX_IMAGE_UPLOAD_MB, env.MAX_PDF_UPLOAD_MB) * 1024 * 1024),
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const allowedMimes = new Set([
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
      'application/pdf',
      'application/x-pdf',
      // Some mobile browsers report generic MIME for valid PDFs; magic-byte check enforces real format below
      'application/octet-stream',
    ]);
    const mime = (file.mimetype || '').toLowerCase();
    const ext = (file.originalname || '').toLowerCase();
    const hasAllowedExt = /\.(jpe?g|png|webp|pdf)$/.test(ext);
    if (!allowedMimes.has(mime) && !(mime === '' && hasAllowedExt)) {
      cb(new BadRequestError('Only JPEG, PNG, WebP images and PDF files are allowed.'));
      return;
    }
    cb(null, true);
  },
});
