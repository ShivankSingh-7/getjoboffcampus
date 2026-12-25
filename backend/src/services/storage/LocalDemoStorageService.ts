import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { StorageService, StoredAssetResult, UploadInput } from './StorageService.js';
import { env } from '../../config/env.js';

const DEMO_UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads-demo');

/**
 * Safe local disk storage strictly for non-production development/testing when
 * Cloudinary credentials are not yet configured. Never used in production.
 */
export class LocalDemoStorageService implements StorageService {
  readonly providerName = 'local-demo' as const;

  async upload(input: UploadInput): Promise<StoredAssetResult> {
    if (env.isProduction) {
      throw new Error('LocalDemoStorageService is disabled in production.');
    }
    const id = crypto.randomBytes(16).toString('hex');
    const safeExt = input.extension.replace(/[^a-z0-9]/gi, '').toLowerCase() || (input.kind === 'pdf' ? 'pdf' : 'png');
    const storageKey = `${input.folder}/${id}.${safeExt}`;
    const targetPath = path.resolve(DEMO_UPLOAD_ROOT, storageKey);
    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, input.buffer);

    return {
      provider: 'local-demo',
      providerPublicId: storageKey,
      resourceType: input.kind === 'pdf' ? 'raw' : 'image',
      format: safeExt,
      storageKey,
      bytes: input.buffer.length,
      secureUrl: `/api/v1/assets/demo/${encodeURIComponent(storageKey)}`,
      visibility: input.visibility,
      deliveryType: input.visibility === 'private' ? 'authenticated' : 'upload',
    };
  }

  async delete(params: { providerPublicId: string }): Promise<void> {
    const safe = params.providerPublicId.replace(/\.\./g, '');
    const targetPath = path.resolve(DEMO_UPLOAD_ROOT, safe);
    if (!targetPath.startsWith(DEMO_UPLOAD_ROOT)) return;
    await fs.unlink(targetPath).catch(() => undefined);
  }

  getDeliveryUrl(params: {
    providerPublicId: string;
    download?: boolean;
  }): string {
    const dl = params.download ? '?download=1' : '';
    return `/api/v1/assets/demo/${encodeURIComponent(params.providerPublicId)}${dl}`;
  }

  static resolveSafePath(storageKey: string): string | null {
    if (storageKey.includes('..') || storageKey.includes('\\')) return null;
    const resolved = path.resolve(DEMO_UPLOAD_ROOT, storageKey);
    if (!resolved.startsWith(DEMO_UPLOAD_ROOT + path.sep)) return null;
    return resolved;
  }
}
