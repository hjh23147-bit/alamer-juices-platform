import { cookies } from 'next/headers';
import { jsonNoStore } from '@/lib/security/headers';
import {
  generateRandomToken,
  getCsrfCookieName,
  getCurrentAdminSession,
} from '@/lib/security/session';

export async function GET() {
  const session = await getCurrentAdminSession();
  if (session) {
    return jsonNoStore({ csrfToken: session.csrfToken });
  }

  const cookieStore = await cookies();
  const cookieName = getCsrfCookieName();
  let token = cookieStore.get(cookieName)?.value;
  if (!token || token.length < 24) {
    token = generateRandomToken(24);
    const isHttps = (process.env.NEXT_PUBLIC_APP_URL ?? '').startsWith('https://');
    cookieStore.set(cookieName, token, {
      httpOnly: false,
      secure: isHttps || process.env.FORCE_SECURE_COOKIES === 'true',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 4,
    });
  }

  return jsonNoStore({ csrfToken: token });
}
