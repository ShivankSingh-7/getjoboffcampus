export type LogicalFolder =
  | 'company-logos'
  | 'job-images'
  | 'resource-thumbnails'
  | 'cheat-sheets'
  | 'short-notes'
  | 'interview-materials';

export type AssetKind = 'image' | 'pdf';
export type AssetVisibility = 'public' | 'private';

export interface UploadInput {
  buffer: Buffer;
  folder: LogicalFolder;
  kind: AssetKind;
  mimeType: string;
  extension: string;
  visibility: AssetVisibility;
}

export interface StoredAssetResult {
  provider: 'cloudinary' | 'local-demo';
  providerPublicId: string;
  resourceType: 'image' | 'raw';
  format: string;
  storageKey: string;
  bytes: number;
  width?: number;
  height?: number;
  secureUrl: string;
  visibility: AssetVisibility;
  deliveryType: 'upload' | 'authenticated';
}

export interface StorageService {
  readonly providerName: 'cloudinary' | 'local-demo';
  upload(input: UploadInput): Promise<StoredAssetResult>;
  delete(params: {
    providerPublicId: string;
    resourceType: 'image' | 'raw';
    visibility: AssetVisibility;
    deliveryType?: 'upload' | 'authenticated';
  }): Promise<void>;
  getDeliveryUrl(params: {
    providerPublicId: string;
    resourceType: 'image' | 'raw';
    format: string;
    visibility: AssetVisibility;
    deliveryType?: 'upload' | 'authenticated';
    download?: boolean;
    fileName?: string;
    width?: number;
  }): string;
}
