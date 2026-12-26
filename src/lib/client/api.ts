'use client';

let cachedCsrfToken: string | null = null;

function readCsrfCookie(): string | null {
  if (typeof document === 'undefined') return null;
  const cookies = document.cookie.split(';');
  for (const part of cookies) {
    const trimmed = part.trim();
    if (trimmed.startsWith('__Host-alamer_csrf=')) {
      return decodeURIComponent(trimmed.slice('__Host-alamer_csrf='.length));
    }
    if (trimmed.startsWith('alamer_csrf=')) {
      return decodeURIComponent(trimmed.slice('alamer_csrf='.length));
    }
  }
  return null;
}

export function setClientCsrfToken(token: string | null): void {
  cachedCsrfToken = token;
}

export async function getClientCsrfToken(): Promise<string> {
  const fromCookie = readCsrfCookie();
  if (fromCookie && fromCookie.length >= 24) {
    cachedCsrfToken = fromCookie;
    return fromCookie;
  }
  if (cachedCsrfToken && cachedCsrfToken.length >= 24) {
    return cachedCsrfToken;
  }
  const res = await fetch('/api/csrf', { credentials: 'same-origin', cache: 'no-store' });
  if (!res.ok) {
    throw new Error('تعذر تهيئة رمز الحماية.');
  }
  const data = (await res.json()) as { csrfToken: string };
  cachedCsrfToken = data.csrfToken;
  return data.csrfToken;
}

export class ApiClientError extends Error {
  status: number;
  code?: string;
  details?: unknown;
  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiFetch<T>(
  url: string,
  options: RequestInit & { skipCsrf?: boolean } = {}
): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  const headers = new Headers(options.headers);

  const isMutation = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';
  if (isMutation && !options.skipCsrf) {
    const token = await getClientCsrfToken();
    headers.set('x-csrf-token', token);
  }

  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'same-origin',
    cache: 'no-store',
  });

  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  if (text) {
    try {
      parsed = JSON.parse(text) as Record<string, unknown>;
    } catch {
      parsed = {};
    }
  }

  if (!res.ok) {
    throw new ApiClientError(
      typeof parsed.error === 'string' ? parsed.error : 'حدث خطأ أثناء الاتصال بالخادم.',
      res.status,
      typeof parsed.code === 'string' ? parsed.code : undefined,
      parsed.details
    );
  }

  return parsed as T;
}
