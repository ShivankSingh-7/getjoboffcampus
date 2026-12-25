import dotenv from 'dotenv';
import { z } from 'zod';
import crypto from 'node:crypto';

dotenv.config();

const isPlaceholder = (val: string | undefined): boolean => {
  if (!val) return true;
  const trimmed = val.trim();
  if (!trimmed) return true;
  return (
    trimmed.includes('<') ||
    trimmed.includes('>') ||
    trimmed === 'changeme' ||
    trimmed === 'replace-me'
  );
};

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  MONGODB_URI: z.string().optional(),
  JWT_ACCESS_SECRET: z.string().optional(),
  JWT_REFRESH_SECRET: z.string().optional(),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_DAYS: z.coerce.number().int().min(1).max(90).default(14),
  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  COOKIE_DOMAIN: z.string().optional(),
  FRONTEND_ORIGIN: z.string().default('http://localhost:3000'),
  PUBLIC_SITE_URL: z.string().default('http://localhost:3000'),
  SITE_TIMEZONE: z.string().default('Asia/Kolkata'),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  CLOUDINARY_FOLDER_PREFIX: z.string().default('getjoboffcampus'),
  MAX_IMAGE_UPLOAD_MB: z.coerce.number().min(0.5).max(20).default(5),
  MAX_PDF_UPLOAD_MB: z.coerce.number().min(0.5).max(50).default(10),
  MAX_JOB_EXTRA_IMAGES: z.coerce.number().int().min(1).max(10).default(5),
  DEMO_MODE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  ENABLE_SCHEDULER: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
  SCHEDULER_INTERVAL_MS: z.coerce.number().int().min(10000).default(60000),
  ADSENSE_CLIENT_ID: z.string().optional(),
  ADSENSE_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  EMAIL_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const raw = parsed.data;

const isProduction = raw.NODE_ENV === 'production';

// Never allow demo mode in production
if (isProduction && raw.DEMO_MODE) {
  console.error('FATAL: DEMO_MODE must not be enabled in production.');
  process.exit(1);
}

// Validate production secrets strictly
if (isProduction) {
  if (isPlaceholder(raw.MONGODB_URI)) {
    console.error('FATAL: Valid MONGODB_URI is required in production.');
    process.exit(1);
  }
  if (isPlaceholder(raw.JWT_ACCESS_SECRET) || (raw.JWT_ACCESS_SECRET?.length ?? 0) < 32) {
    console.error('FATAL: JWT_ACCESS_SECRET (min 32 chars) is required in production.');
    process.exit(1);
  }
  if (isPlaceholder(raw.JWT_REFRESH_SECRET) || (raw.JWT_REFRESH_SECRET?.length ?? 0) < 32) {
    console.error('FATAL: JWT_REFRESH_SECRET (min 32 chars) is required in production.');
    process.exit(1);
  }
  if (raw.JWT_ACCESS_SECRET === raw.JWT_REFRESH_SECRET) {
    console.error('FATAL: JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be distinct.');
    process.exit(1);
  }
}

// In non-production only, generate ephemeral secrets if omitted so tests/local demo work securely
const devFallbackAccess = crypto.randomBytes(48).toString('hex');
const devFallbackRefresh = crypto.randomBytes(48).toString('hex');

const hasMongoUri = !isPlaceholder(raw.MONGODB_URI);
const hasCloudinary =
  !isPlaceholder(raw.CLOUDINARY_CLOUD_NAME) &&
  !isPlaceholder(raw.CLOUDINARY_API_KEY) &&
  !isPlaceholder(raw.CLOUDINARY_API_SECRET);

export const env = {
  PORT: raw.PORT,
  NODE_ENV: raw.NODE_ENV,
  isProduction,
  isTest: raw.NODE_ENV === 'test',
  MONGODB_URI: hasMongoUri ? raw.MONGODB_URI!.trim() : '',
  hasMongoUri,
  JWT_ACCESS_SECRET: !isPlaceholder(raw.JWT_ACCESS_SECRET)
    ? raw.JWT_ACCESS_SECRET!.trim()
    : devFallbackAccess,
  JWT_REFRESH_SECRET: !isPlaceholder(raw.JWT_REFRESH_SECRET)
    ? raw.JWT_REFRESH_SECRET!.trim()
    : devFallbackRefresh,
  JWT_ACCESS_EXPIRES_IN: raw.JWT_ACCESS_EXPIRES_IN,
  JWT_REFRESH_EXPIRES_DAYS: raw.JWT_REFRESH_EXPIRES_DAYS,
  COOKIE_SECURE: raw.COOKIE_SECURE ?? isProduction,
  COOKIE_SAME_SITE: raw.COOKIE_SAME_SITE,
  COOKIE_DOMAIN: raw.COOKIE_DOMAIN?.trim() || undefined,
  FRONTEND_ORIGINS: raw.FRONTEND_ORIGIN.split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean),
  PUBLIC_SITE_URL: raw.PUBLIC_SITE_URL.trim().replace(/\/+$/, ''),
  SITE_TIMEZONE: raw.SITE_TIMEZONE,
  CLOUDINARY_CLOUD_NAME: hasCloudinary ? raw.CLOUDINARY_CLOUD_NAME!.trim() : '',
  CLOUDINARY_API_KEY: hasCloudinary ? raw.CLOUDINARY_API_KEY!.trim() : '',
  CLOUDINARY_API_SECRET: hasCloudinary ? raw.CLOUDINARY_API_SECRET!.trim() : '',
  CLOUDINARY_FOLDER_PREFIX: raw.CLOUDINARY_FOLDER_PREFIX.trim().replace(/^\/+|\/+$/g, ''),
  hasCloudinary,
  MAX_IMAGE_UPLOAD_MB: raw.MAX_IMAGE_UPLOAD_MB,
  MAX_PDF_UPLOAD_MB: raw.MAX_PDF_UPLOAD_MB,
  MAX_JOB_EXTRA_IMAGES: raw.MAX_JOB_EXTRA_IMAGES,
  DEMO_MODE: !isProduction && raw.DEMO_MODE,
  ENABLE_SCHEDULER: raw.ENABLE_SCHEDULER,
  SCHEDULER_INTERVAL_MS: raw.SCHEDULER_INTERVAL_MS,
  ADSENSE_CLIENT_ID: raw.ADSENSE_CLIENT_ID?.trim() || '',
  ADSENSE_ENABLED: raw.ADSENSE_ENABLED,
  EMAIL_ENABLED: raw.EMAIL_ENABLED,
} as const;
