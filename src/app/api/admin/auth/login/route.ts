import { NextRequest } from 'next/server';
import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';
import { setSessionCookies, verifyGuestLoginCsrf } from '@/lib/security/session';
import { loginSchema } from '@/lib/validation/schemas';
import { authenticateAdmin } from '@/services/auth.service';

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`admin:login:${ip}`, 15, 15 * 60_000);
    if (!rl.allowed) {
      return jsonNoStore(
        { error: 'محاولات تسجيل دخول كثيرة جداً. يرجى الانتظار والمحاولة لاحقاً.' },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
      );
    }

    const csrfValid = await verifyGuestLoginCsrf(request);
    if (!csrfValid) {
      return jsonNoStore(
        { error: 'رمز الحماية CSRF غير صالح. يرجى تحديث الصفحة والمحاولة مجدداً.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = loginSchema.parse(body);

    const result = await authenticateAdmin({
      email: parsed.email,
      password: parsed.password,
      ipAddress: ip,
      userAgent: request.headers.get('user-agent'),
    });

    if (!result.ok) {
      return jsonNoStore({ error: result.error }, { status: result.status });
    }

    await setSessionCookies(result.rawToken, result.csrfToken, result.expiresAt);

    return jsonNoStore({
      user: result.user,
      csrfToken: result.csrfToken,
    });
  } catch (err) {
    return handleApiError(err, 'تعذر تسجيل الدخول.');
  }
}
