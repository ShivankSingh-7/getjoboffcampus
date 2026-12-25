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
    const deliveryType: 'upload' | 'authenticated' =
      input.visibility === 'private' ? 'authenticated' : 'upload';

    const result = await new Promise<{
      public_id: string;
      secure_url: string;
      bytes: number;
      width?: number;
      height?: number;
      format?: string;
      resource_type: string;
      type?: string;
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

    const actualDeliveryType: 'upload' | 'authenticated' =
      result.type === 'authenticated' ? 'authenticated' : deliveryType;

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
      deliveryType: actualDeliveryType,
    };
  }

  /**
   * Creates a tightly constrained short-lived signature so the browser can upload
   * directly to Cloudinary (bypassing Vercel's 4.5 MB serverless body limit for 10 MB PDFs).
   * API secret is never returned to the client.
   */
  createSignedUploadParams(params: {
    folder: string;
    kind: 'image' | 'pdf';
    deliveryType: 'upload' | 'authenticated';
  }): {
    uploadUrl: string;
    apiKey: string;
    cloudName: string;
    resourceType: 'image' | 'raw';
    deliveryType: 'upload' | 'authenticated';
    folder: string;
    publicId: string;
    timestamp: number;
    signature: string;
    expectedPublicId: string;
  } {
    const cloudinary = getCloudinary();
    const timestamp = Math.floor(Date.now() / 1000);
    const generatedId = crypto.randomBytes(16).toString('hex');
    const folderPath = `${env.CLOUDINARY_FOLDER_PREFIX}/${params.folder}`;
    const publicId = params.kind === 'pdf' ? `${generatedId}.pdf` : generatedId;
    const resourceType: 'image' | 'raw' = params.kind === 'pdf' ? 'raw' : 'image';

    const paramsToSign: Record<string, string | number> = {
      folder: folderPath,
      public_id: publicId,
      timestamp,
      type: params.deliveryType,
    };

    const signature = cloudinary.utils.api_sign_request(
      paramsToSign,
      env.CLOUDINARY_API_SECRET
    );

    return {
      uploadUrl: `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`,
      apiKey: env.CLOUDINARY_API_KEY,
      cloudName: env.CLOUDINARY_CLOUD_NAME,
      resourceType,
      deliveryType: params.deliveryType,
      folder: folderPath,
      publicId,
      timestamp,
      signature,
      expectedPublicId: `${folderPath}/${publicId}`,
    };
  }

  async verifyUploadedResource(params: {
    publicId: string;
    resourceType: 'image' | 'raw';
    deliveryType: 'upload' | 'authenticated';
  }): Promise<{
    publicId: string;
    secureUrl: string;
    bytes: number;
    format: string;
    width?: number;
    height?: number;
    resourceType: 'image' | 'raw';
    deliveryType: 'upload' | 'authenticated';
  }> {
    const cloudinary = getCloudinary();
    const res = await cloudinary.api.resource(params.publicId, {
      resource_type: params.resourceType,
      type: params.deliveryType,
    });
    return {
      publicId: res.public_id,
      secureUrl: res.secure_url,
      bytes: res.bytes,
      format: res.format || (params.resourceType === 'raw' ? 'pdf' : 'jpg'),
      width: res.width,
      height: res.height,
      resourceType: params.resourceType,
      deliveryType: res.type === 'authenticated' ? 'authenticated' : 'upload',
    };
  }

  async delete(params: {
    providerPublicId: string;
    resourceType: 'image' | 'raw';
    visibility: 'public' | 'private';
    deliveryType?: 'upload' | 'authenticated';
  }): Promise<void> {
    const cloudinary = getCloudinary();
    const actualType =
      params.deliveryType ?? (params.visibility === 'private' ? 'authenticated' : 'upload');
    await cloudinary.uploader.destroy(params.providerPublicId, {
      resource_type: params.resourceType,
      type: actualType,
      invalidate: true,
    });
  }

  getDeliveryUrl(params: {
    providerPublicId: string;
    resourceType: 'image' | 'raw';
    format: string;
    visibility: 'public' | 'private';
    deliveryType?: 'upload' | 'authenticated';
    download?: boolean;
    fileName?: string;
    width?: number;
  }): string {
    const cloudinary = getCloudinary();
    const actualType: 'upload' | 'authenticated' =
      params.deliveryType ?? (params.visibility === 'private' ? 'authenticated' : 'upload');

    if (params.resourceType === 'raw') {
      // Use signed Cloudinary API download URL for BOTH authenticated PDFs AND attachment downloads.
      // This avoids 404 mismatches when an asset was originally uploaded with type='authenticated'
      // and guarantees proper Content-Type (application/pdf) and Content-Disposition headers.
      if (actualType === 'authenticated' || params.download) {
        const formatArg = params.providerPublicId.toLowerCase().endsWith('.pdf')
          ? ''
          : params.format || 'pdf';
        return cloudinary.utils.private_download_url(params.providerPublicId, formatArg, {
          resource_type: 'raw',
          type: actualType,
          attachment: Boolean(params.download),
          expires_at: Math.floor(Date.now() / 1000) + 600, // 10 min link
        });
      }
      return cloudinary.url(params.providerPublicId, {
        resource_type: 'raw',
        type: 'upload',
        secure: true,
      });
    }

    return cloudinary.url(params.providerPublicId, {
      resource_type: 'image',
      type: actualType,
      sign_url: actualType === 'authenticated',
      secure: true,
      fetch_format: 'auto',
      quality: 'auto',
      ...(params.width ? { width: params.width, crop: 'limit' } : {}),
    });
  }
}
