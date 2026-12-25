import { DEFAULT_PUBLIC_SETTINGS } from './constants';
import type { PublicSettingsDTO } from './types';

export interface ServerApiResult<T> {
  ok: boolean;
  data?: T;
  meta?: Record<string, unknown>;
  status: number;
  error?: { code: string; message: string };
}

function getInternalBase(): string {
  return (process.env.API_INTERNAL_URL || 'http://localhost:5000').replace(/\/+$/, '');
}

export async function serverApiGet<T>(
  path: string,
  options?: { revalidate?: number | false; tags?: string[] }
): Promise<ServerApiResult<T>> {
  const url = `${getInternalBase()}/api/v1${path}`;
  try {
    const res = await fetch(url, {
      method: 'GET',
      cache: options?.revalidate === false ? 'no-store' : 'default',
      next:
        options?.revalidate === false
          ? undefined
          : {
              revalidate: options?.revalidate ?? 60,
              ...(options?.tags ? { tags: options.tags } : {}),
            },
      signal: AbortSignal.timeout(6000),
    });

    const json = await res.json().catch(() => null);
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: json?.error ?? { code: 'API_ERROR', message: 'Unable to load content right now.' },
      };
    }

    return {
      ok: true,
      status: res.status,
      data: json?.data as T,
      meta: json?.meta as Record<string, unknown> | undefined,
    };
  } catch {
    return {
      ok: false,
      status: 503,
      error: { code: 'API_UNREACHABLE', message: 'Service temporarily unavailable.' },
    };
  }
}

export async function getPublicSettingsServer(): Promise<PublicSettingsDTO> {
  const res = await serverApiGet<PublicSettingsDTO>('/public/settings', {
    revalidate: 120,
    tags: ['settings'],
  });
  return res.ok && res.data ? res.data : DEFAULT_PUBLIC_SETTINGS;
}
