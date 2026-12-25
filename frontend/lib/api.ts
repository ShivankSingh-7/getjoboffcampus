'use client';

export interface ApiResult<T> {
  ok: boolean;
  data?: T;
  meta?: Record<string, unknown>;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  status: number;
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split('=').slice(1).join('=')) : null;
}

let memoryCsrfToken: string | null = null;
export function setCsrfToken(token: string | null): void {
  memoryCsrfToken = token;
}

function getCsrfToken(): string | null {
  return readCookie('gjo_csrf') || memoryCsrfToken;
}

async function rawFetch(path: string, init: RequestInit): Promise<Response> {
  const method = (init.method || 'GET').toUpperCase();
  const headers = new Headers(init.headers);

  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrf = getCsrfToken();
    if (csrf) headers.set('X-CSRF-Token', csrf);
  }

  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  return fetch(`/api/v1${path}`, {
    ...init,
    method,
    headers,
    credentials: 'include',
  });
}

let refreshPromise: Promise<boolean> | null = null;

async function tryRefreshSession(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const res = await rawFetch('/auth/refresh', { method: 'POST' });
      if (!res.ok) return false;
      const body = await res.json().catch(() => null);
      if (body?.data?.csrfToken) setCsrfToken(body.data.csrfToken);
      return true;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
  allowRetry = true
): Promise<ApiResult<T>> {
  let res: Response;
  try {
    res = await rawFetch(path, init);
  } catch {
    return {
      ok: false,
      status: 0,
      error: { code: 'NETWORK_ERROR', message: 'Unable to reach the server. Check your connection.' },
    };
  }

  if (
    res.status === 401 &&
    allowRetry &&
    !path.startsWith('/auth/login') &&
    !path.startsWith('/auth/refresh') &&
    !path.startsWith('/auth/register')
  ) {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      return apiFetch<T>(path, init, false);
    }
  }

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const fallbackMessage =
      res.status === 413
        ? 'File or request is too large (HTTP 413).'
        : res.status === 504
          ? 'Server timed out (HTTP 504). Please try again.'
          : `Request failed (HTTP ${res.status}). Please try again.`;
    return {
      ok: false,
      status: res.status,
      error: json?.error ?? { code: 'REQUEST_FAILED', message: fallbackMessage },
    };
  }

  return {
    ok: true,
    status: res.status,
    data: json?.data as T,
    meta: json?.meta as Record<string, unknown> | undefined,
  };
}
