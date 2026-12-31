import { NextResponse, type NextRequest } from 'next/server';
import { buildCspHeader } from '@/lib/security/headers';

const ALLOWED_METHODS = new Set(['GET', 'HEAD', 'POST', 'PATCH', 'DELETE', 'OPTIONS']);

export function middleware(request: NextRequest) {
  if (!ALLOWED_METHODS.has(request.method.toUpperCase())) {
    return new NextResponse('Method Not Allowed', { status: 405 });
  }

  const nonce = btoa(crypto.randomUUID());
  const cspHeader = buildCspHeader(nonce);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  // Next.js App Router extracts the per-request script nonce from the incoming
  // Content-Security-Policy request header so inline hydration scripts receive nonce="...".
  requestHeaders.set('Content-Security-Policy', cspHeader);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  const pathname = request.nextUrl.pathname;

  response.headers.set('Content-Security-Policy', cspHeader);
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=(), usb=()'
  );

  if (pathname.startsWith('/admin') || pathname.startsWith('/order/') || pathname.startsWith('/api/')) {
    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|icons/|images/|sw.js).*)',
  ],
};
