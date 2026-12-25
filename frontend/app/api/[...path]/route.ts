import { type NextRequest, NextResponse } from 'next/server';

const HOP_BY_HOP_REQUEST_HEADERS = new Set([
  'host',
  'connection',
  'content-length',
  'transfer-encoding',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailers',
  'upgrade',
]);

const HOP_BY_HOP_RESPONSE_HEADERS = new Set([
  'connection',
  'transfer-encoding',
  'keep-alive',
  'content-encoding',
  'content-length',
]);

async function proxyRequest(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<NextResponse> {
  const { path } = await context.params;
  const apiBase = (process.env.API_INTERNAL_URL || 'http://localhost:5000').replace(/\/+$/, '');
  const targetPath = path.map(encodeURIComponent).join('/');
  const search = req.nextUrl.search;
  const targetUrl = `${apiBase}/api/${targetPath}${search}`;

  const forwardHeaders = new Headers();
  req.headers.forEach((value, key) => {
    if (!HOP_BY_HOP_REQUEST_HEADERS.has(key.toLowerCase())) {
      forwardHeaders.set(key, value);
    }
  });

  const isBodyMethod = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
  const body = isBodyMethod ? await req.arrayBuffer() : undefined;

  let upstream: Response;
  try {
    upstream = await fetch(targetUrl, {
      method: req.method,
      headers: forwardHeaders,
      body: body && body.byteLength > 0 ? body : undefined,
      redirect: 'manual',
      cache: 'no-store',
    });
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'API_UNREACHABLE',
          message: 'Backend API service is currently unreachable.',
        },
      },
      { status: 503 }
    );
  }

  const responseHeaders = new Headers();
  upstream.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (lower === 'set-cookie' || HOP_BY_HOP_RESPONSE_HEADERS.has(lower)) return;
    responseHeaders.set(key, value);
  });

  // Preserve multiple Set-Cookie headers cleanly
  const setCookies =
    typeof (upstream.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie === 'function'
      ? (upstream.headers as unknown as { getSetCookie: () => string[] }).getSetCookie()
      : [];

  if (setCookies.length > 0) {
    for (const cookie of setCookies) {
      responseHeaders.append('Set-Cookie', cookie);
    }
  } else {
    const singleCookie = upstream.headers.get('set-cookie');
    if (singleCookie) responseHeaders.append('Set-Cookie', singleCookie);
  }

  // Never cache private/admin/auth/redirect responses
  const isPrivateRoute =
    targetPath.includes('auth/') ||
    targetPath.includes('admin/') ||
    targetPath.includes('me/') ||
    upstream.status >= 300;
  if (isPrivateRoute) {
    responseHeaders.set('Cache-Control', 'no-store');
  }

  if (upstream.status === 204 || upstream.status === 304) {
    return new NextResponse(null, { status: upstream.status, headers: responseHeaders });
  }

  const responseBody = await upstream.arrayBuffer();
  return new NextResponse(responseBody, {
    status: upstream.status,
    headers: responseHeaders,
  });
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PUT = proxyRequest;
export const PATCH = proxyRequest;
export const DELETE = proxyRequest;
export const OPTIONS = proxyRequest;
export const dynamic = 'force-dynamic';
