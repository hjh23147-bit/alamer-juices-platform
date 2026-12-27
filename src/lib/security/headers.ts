import { NextResponse } from 'next/server';

export function buildCspHeader(nonce: string): string {
  const isDev = process.env.NODE_ENV !== 'production';
  // Note: Next.js App Router hydrates RSC payloads via inline scripts bearing the request nonce.
  // In production we strictly omit 'unsafe-eval' and 'unsafe-inline' for script-src.
  const scriptSrc = isDev
    ? `'self' 'nonce-${nonce}' 'unsafe-eval'`
    : `'self' 'nonce-${nonce}' 'strict-dynamic'`;

  const rawSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseOrigin = rawSupabaseUrl ? new URL(rawSupabaseUrl).origin : '';

  const imgSrc = [`'self'`, 'data:', 'blob:', 'https://*.vercel.app', supabaseOrigin]
    .filter(Boolean)
    .join(' ');
  const connectSrc = [`'self'`, supabaseOrigin].filter(Boolean).join(' ');

  return [
    `default-src 'self'`,
    `base-uri 'self'`,
    `object-src 'none'`,
    `frame-ancestors 'none'`,
    `form-action 'self'`,
    `script-src ${scriptSrc}`,
    // TODO(security): Tailwind / React style attributes for dynamic brand theme CSS variables require style-src 'unsafe-inline'; consider nonce-based CSS variables in a future iteration.
    `style-src 'self' 'unsafe-inline'`,
    `font-src 'self' data:`,
    `img-src ${imgSrc}`,
    `connect-src ${connectSrc}`,
    `manifest-src 'self'`,
    `worker-src 'self'`,
  ].join('; ');
}

export function jsonNoStore<T>(data: T, init?: ResponseInit): NextResponse<T> {
  const res = NextResponse.json(data, init);
  res.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.headers.set('Pragma', 'no-cache');
  res.headers.set('X-Content-Type-Options', 'nosniff');
  return res;
}
