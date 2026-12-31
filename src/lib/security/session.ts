import crypto from 'crypto';
import { cookies } from 'next/headers';
import { isDatabaseUnavailableError, query } from '@/lib/db/pool';
import { type AdminRole, hasPermission, type Permission } from './rbac';

const ABSOLUTE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const IDLE_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours inactivity timeout

function isSecureCookieMode(): boolean {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? '';
  if (appUrl.startsWith('https://')) return true;
  if (process.env.FORCE_SECURE_COOKIES === 'true') return true;
  if (process.env.VERCEL === '1') return true;
  return false;
}

export function getSessionCookieName(): string {
  // Use __Host- prefix whenever serving over HTTPS (mandatory hardened cookie prefix).
  return isSecureCookieMode() ? '__Host-alamer_session' : 'alamer_session';
}

export function getCsrfCookieName(): string {
  return isSecureCookieMode() ? '__Host-alamer_csrf' : 'alamer_csrf';
}

export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function generateRandomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export interface AdminSessionUser {
  id: string;
  fullName: string;
  email: string;
  role: AdminRole;
  isActive: boolean;
  sessionId: string;
  csrfToken: string;
}

export async function createAdminSession(params: {
  userId: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<{ rawToken: string; csrfToken: string; expiresAt: Date }> {
  const rawToken = generateRandomToken(32);
  const tokenHash = hashToken(rawToken);
  const csrfToken = generateRandomToken(24);
  const expiresAt = new Date(Date.now() + ABSOLUTE_TTL_MS);

  await query(
    `INSERT INTO admin_sessions (user_id, token_hash, csrf_token, ip_address, user_agent, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      params.userId,
      tokenHash,
      csrfToken,
      params.ipAddress ?? null,
      params.userAgent ? params.userAgent.slice(0, 300) : null,
      expiresAt.toISOString(),
    ]
  );

  return { rawToken, csrfToken, expiresAt };
}

export async function setSessionCookies(rawToken: string, csrfToken: string, expiresAt: Date): Promise<void> {
  const cookieStore = await cookies();
  const secure = isSecureCookieMode();

  cookieStore.set(getSessionCookieName(), rawToken, {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  });

  // Separate non-HttpOnly double-submit CSRF cookie (paired with DB-stored csrf_token)
  cookieStore.set(getCsrfCookieName(), csrfToken, {
    httpOnly: false,
    secure,
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  });
}

export async function clearSessionCookies(): Promise<void> {
  const cookieStore = await cookies();
  const secure = isSecureCookieMode();
  cookieStore.set(getSessionCookieName(), '', {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  cookieStore.set(getCsrfCookieName(), '', {
    httpOnly: false,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

export async function invalidateAllUserSessions(userId: string): Promise<void> {
  await query(`DELETE FROM admin_sessions WHERE user_id = $1`, [userId]);
}

export async function invalidateSessionByRawToken(rawToken: string): Promise<void> {
  const tokenHash = hashToken(rawToken);
  await query(`DELETE FROM admin_sessions WHERE token_hash = $1`, [tokenHash]);
}

export async function getCurrentAdminSession(): Promise<AdminSessionUser | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(getSessionCookieName())?.value;
  if (!rawToken || rawToken.length < 32) {
    return null;
  }

  const tokenHash = hashToken(rawToken);
  try {
    const res = await query<{
      session_id: string;
      csrf_token: string;
      expires_at: Date;
      last_activity_at: Date;
      user_id: string;
      full_name: string;
      email: string;
      role: AdminRole;
      is_active: boolean;
    }>(
      `SELECT
         s.id AS session_id,
         s.csrf_token,
         s.expires_at,
         s.last_activity_at,
         u.id AS user_id,
         u.full_name,
         u.email,
         u.role,
         u.is_active
       FROM admin_sessions s
       JOIN admin_users u ON u.id = s.user_id
       WHERE s.token_hash = $1`,
      [tokenHash]
    );

    const row = res.rows[0];
    if (!row) {
      return null;
    }

    const now = Date.now();
    const expired = new Date(row.expires_at).getTime() <= now;
    const idleExpired = now - new Date(row.last_activity_at).getTime() > IDLE_TTL_MS;

    if (!row.is_active || expired || idleExpired) {
      await query(`DELETE FROM admin_sessions WHERE id = $1`, [row.session_id]);
      return null;
    }

    // Refresh last_activity_at every 5 minutes to avoid DB write on every GET
    if (now - new Date(row.last_activity_at).getTime() > 5 * 60 * 1000) {
      await query(`UPDATE admin_sessions SET last_activity_at = NOW() WHERE id = $1`, [row.session_id]);
    }

    return {
      id: row.user_id,
      fullName: row.full_name,
      email: row.email,
      role: row.role,
      isActive: row.is_active,
      sessionId: row.session_id,
      csrfToken: row.csrf_token,
    };
  } catch (err) {
    if (isDatabaseUnavailableError(err)) {
      return null;
    }
    throw err;
  }
}

export function verifyCsrfTokenFromRequest(request: Request, expectedToken: string): boolean {
  const provided = request.headers.get('x-csrf-token');
  if (!provided || !expectedToken) {
    return false;
  }
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expectedToken, 'utf8');
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

export async function requireAdminAuth(
  request: Request,
  permission?: Permission,
  options: { requireCsrf?: boolean } = {}
): Promise<{ user: AdminSessionUser } | { error: string; status: number }> {
  const session = await getCurrentAdminSession();
  if (!session) {
    return { error: 'يرجى تسجيل الدخول للوصول إلى لوحة الإدارة.', status: 401 };
  }

  const method = request.method.toUpperCase();
  const isMutation = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';
  const checkCsrf = options.requireCsrf ?? isMutation;
  if (checkCsrf && !verifyCsrfTokenFromRequest(request, session.csrfToken)) {
    return { error: 'رمز الحماية CSRF غير صالح أو مفقود. يرجى تحديث الصفحة والمحاولة مرة أخرى.', status: 403 };
  }

  if (permission && !hasPermission(session.role, permission)) {
    return { error: 'لا تملك الصلاحية اللازمة لتنفيذ هذا الإجراء.', status: 403 };
  }

  return { user: session };
}

export async function verifyGuestLoginCsrf(request: Request): Promise<boolean> {
  const cookieStore = await cookies();
  const cookieToken = cookieStore.get(getCsrfCookieName())?.value;
  const headerToken = request.headers.get('x-csrf-token');
  if (!cookieToken || !headerToken || cookieToken.length < 24) {
    return false;
  }
  const a = Buffer.from(cookieToken, 'utf8');
  const b = Buffer.from(headerToken, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
