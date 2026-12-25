import { env } from '../../config/env.js';
import type { StorageService } from './StorageService.js';
import { CloudinaryStorageService } from './CloudinaryStorageService.js';
import { LocalDemoStorageService } from './LocalDemoStorageService.js';
import { ServiceUnavailableError } from '../../utils/errors.js';

let cachedService: StorageService | null = null;

export function getStorageService(): StorageService {
  if (cachedService) return cachedService;
  if (env.hasCloudinary) {
    cachedService = new CloudinaryStorageService();
    return cachedService;
  }
  if (!env.isProduction) {
    cachedService = new LocalDemoStorageService();
    return cachedService;
  }
  throw new ServiceUnavailableError('File storage (Cloudinary) is not configured.', 'STORAGE_UNAVAILABLE');
}

export * from './StorageService.js';
export { CloudinaryStorageService } from './CloudinaryStorageService.js';
export { LocalDemoStorageService } from './LocalDemoStorageService.js';
