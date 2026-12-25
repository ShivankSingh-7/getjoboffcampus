import crypto from 'node:crypto';
import type { StorageService, StoredAssetResult, UploadInput } from './StorageService.js';
import { getCloudinary } from '../../config/cloudinary.js';
import { env } from '../../config/env.js';

export class CloudinaryStorageService implements StorageService {
  readonly providerName = 'cloudinary' as const;

  async upload(input: UploadInput): Promise<StoredAssetResult> {
    const cloudinary = getCloudinary();
    const generatedId = crypto.randomBytes(16).toString('hex');
    const folderPath = `${env.CLOUDINARY_FOLDER_PREFIX}/${input.folder}`;
    const resourceType: 'image' | 'raw' = input.kind === 'pdf' ? 'raw' : 'image';
    const deliveryType = input.visibility === 'private' ? 'authenticated' : 'upload';

    const result = await new Promise<{
      public_id: string;
      secure_url: string;
      bytes: number;
      width?: number;
      height?: number;
      format?: string;
      resource_type: string;
    }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: folderPath,
          public_id: input.kind === 'pdf' ? `${generatedId}.pdf` : generatedId,
          resource_type: resourceType,
          type: deliveryType,
          overwrite: false,
          unique_filename: false,
          invalidate: true,
        },
        (error, res) => {
          if (error || !res) {
            return reject(error ?? new Error('Empty Cloudinary upload result'));
          }
          resolve(res);
        }
      );
      stream.end(input.buffer);
    });

    return {
      provider: 'cloudinary',
      providerPublicId: result.public_id,
      resourceType,
      format: result.format || input.extension,
      storageKey: result.public_id,
      bytes: result.bytes,
      width: result.width,
      height: result.height,
      secureUrl: result.secure_url,
      visibility: input.visibility,
    };
  }

  async delete(params: {
    providerPublicId: string;
    resourceType: 'image' | 'raw';
    visibility: 'public' | 'private';
  }): Promise<void> {
    const cloudinary = getCloudinary();
    await cloudinary.uploader.destroy(params.providerPublicId, {
      resource_type: params.resourceType,
      type: params.visibility === 'private' ? 'authenticated' : 'upload',
      invalidate: true,
    });
  }

  getDeliveryUrl(params: {
    providerPublicId: string;
    resourceType: 'image' | 'raw';
    format: string;
    visibility: 'public' | 'private';
    download?: boolean;
    fileName?: string;
    width?: number;
  }): string {
    const cloudinary = getCloudinary();
    const isPrivate = params.visibility === 'private';

    if (params.resourceType === 'raw') {
      if (isPrivate) {
        return cloudinary.url(params.providerPublicId, {
          resource_type: 'raw',
          type: 'authenticated',
          sign_url: true,
          secure: true,
          ...(params.download ? { flags: 'attachment' } : {}),
        });
      }
      return cloudinary.url(params.providerPublicId, {
        resource_type: 'raw',
        type: 'upload',
        secure: true,
        ...(params.download ? { flags: 'attachment' } : {}),
      });
    }

    return cloudinary.url(params.providerPublicId, {
      resource_type: 'image',
      type: isPrivate ? 'authenticated' : 'upload',
      sign_url: isPrivate,
      secure: true,
      fetch_format: 'auto',
      quality: 'auto',
      ...(params.width ? { width: params.width, crop: 'limit' } : {}),
    });
  }
}
