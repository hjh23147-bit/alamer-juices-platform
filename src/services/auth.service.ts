import { query } from '@/lib/db/pool';
import { hashPassword, validatePasswordStrength, verifyPassword } from '@/lib/security/password';
import { type AdminRole } from '@/lib/security/rbac';
import { createAdminSession, invalidateAllUserSessions } from '@/lib/security/session';
import { recordAuditLog } from './audit.service';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MINUTES = 15;

export interface AdminUserPublic {
  id: string;
  full_name: string;
  email: string;
  role: AdminRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export async function authenticateAdmin(params: {
  email: string;
  password: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<
  | {
      ok: true;
      user: AdminUserPublic;
      rawToken: string;
      csrfToken: string;
      expiresAt: Date;
    }
  | { ok: false; error: string; status: number }
> {
  const identifier = params.email.trim().toLowerCase();

  const res = await query<{
    id: string;
    full_name: string;
    email: string;
    password_hash: string;
    role: AdminRole;
    is_active: boolean;
    failed_login_attempts: number;
    locked_until: Date | null;
    created_at: string;
    updated_at: string;
  }>(
    `SELECT * FROM admin_users WHERE LOWER(email) = $1 OR LOWER(username) = $1 LIMIT 1`,
    [identifier]
  );

  const user = res.rows[0];
  if (!user) {
    // Timing-safe dummy verification to reduce user enumeration timing signal
    await verifyPassword(params.password, 'scrypt$16384$8$1$0000000000000000$' + '0'.repeat(128));
    return { ok: false, error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.', status: 401 };
  }

  if (!user.is_active) {
    return { ok: false, error: 'تم تعطيل هذا الحساب. يرجى مراجعة المالك.', status: 403 };
  }

  if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
    return {
      ok: false,
      error: 'تم قفل الحساب مؤقتاً بسبب محاولات دخول متكررة فاشلة. يرجى المحاولة لاحقاً.',
      status: 429,
    };
  }

  const valid = await verifyPassword(params.password, user.password_hash);
  if (!valid) {
    const nextAttempts = user.failed_login_attempts + 1;
    const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS;
    await query(
      `UPDATE admin_users
       SET failed_login_attempts = $1,
           locked_until = CASE WHEN $2 THEN NOW() + ($3 || ' minutes')::interval ELSE NULL END
       WHERE id = $4`,
      [nextAttempts, shouldLock, LOCKOUT_DURATION_MINUTES, user.id]
    );
    return { ok: false, error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.', status: 401 };
  }

  await query(
    `UPDATE admin_users SET failed_login_attempts = 0, locked_until = NULL WHERE id = $1`,
    [user.id]
  );

  const session = await createAdminSession({
    userId: user.id,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  await recordAuditLog({
    actorUserId: user.id,
    actorEmail: user.email,
    action: 'auth.login',
    entityType: 'admin_users',
    entityId: user.id,
    afterData: { role: user.role },
  });

  return {
    ok: true,
    user: {
      id: user.id,
      full_name: user.full_name,
      email: user.email,
      role: user.role,
      is_active: user.is_active,
      created_at: user.created_at,
      updated_at: user.updated_at,
    },
    ...session,
  };
}

export async function listAdminUsers(): Promise<AdminUserPublic[]> {
  const res = await query<AdminUserPublic>(
    `SELECT id, full_name, email, role, is_active, created_at, updated_at
     FROM admin_users
     ORDER BY created_at ASC`
  );
  return res.rows;
}

export async function createAdminUser(
  data: {
    full_name: string;
    email: string;
    password: string;
    role: AdminRole;
    is_active: boolean;
  },
  actor: { id: string; email: string }
): Promise<AdminUserPublic> {
  const email = data.email.trim().toLowerCase();
  const strength = validatePasswordStrength(data.password, [email, data.full_name, 'alamer']);
  if (!strength.valid) {
    throw new Error(strength.reason || 'كلمة المرور ضعيفة.');
  }

  const passwordHash = await hashPassword(data.password);
  const res = await query<AdminUserPublic>(
    `INSERT INTO admin_users (full_name, email, password_hash, role, is_active)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, full_name, email, role, is_active, created_at, updated_at`,
    [data.full_name.trim(), email, passwordHash, data.role, data.is_active]
  );
  const created = res.rows[0]!;

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: 'admin_user.create',
    entityType: 'admin_users',
    entityId: created.id,
    afterData: created,
  });

  return created;
}

export async function updateAdminUser(
  id: string,
  data: {
    full_name?: string;
    role?: AdminRole;
    is_active?: boolean;
    new_password?: string;
  },
  actor: { id: string; email: string }
): Promise<AdminUserPublic> {
  const curRes = await query<AdminUserPublic>(
    `SELECT id, full_name, email, role, is_active, created_at, updated_at
     FROM admin_users WHERE id = $1`,
    [id]
  );
  const before = curRes.rows[0];
  if (!before) throw new Error('المستخدم غير موجود.');

  // Protect against locking out the last active OWNER
  const demotingOrDeactivatingOwner =
    before.role === 'OWNER' &&
    ((data.role && data.role !== 'OWNER') || data.is_active === false);

  if (demotingOrDeactivatingOwner) {
    const ownersRes = await query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM admin_users WHERE role = 'OWNER' AND is_active = TRUE AND id <> $1`,
      [id]
    );
    if (Number(ownersRes.rows[0]?.count ?? 0) === 0) {
      throw new Error('لا يمكن تعطيل أو تغيير دور آخر حساب مالك نشط في النظام.');
    }
  }

  let nextHash: string | null = null;
  if (data.new_password) {
    const strength = validatePasswordStrength(data.new_password, [
      before.email,
      data.full_name ?? before.full_name,
    ]);
    if (!strength.valid) {
      throw new Error(strength.reason || 'كلمة المرور ضعيفة.');
    }
    nextHash = await hashPassword(data.new_password);
  }

  const res = await query<AdminUserPublic>(
    `UPDATE admin_users
     SET full_name = $1,
         role = $2,
         is_active = $3,
         password_hash = COALESCE($4, password_hash)
     WHERE id = $5
     RETURNING id, full_name, email, role, is_active, created_at, updated_at`,
    [
      data.full_name?.trim() ?? before.full_name,
      data.role ?? before.role,
      data.is_active ?? before.is_active,
      nextHash,
      id,
    ]
  );
  const after = res.rows[0]!;

  // Security rule: invalidate ALL active sessions if account deactivated, role changed, or password changed
  if (data.is_active === false || data.new_password || (data.role && data.role !== before.role)) {
    await invalidateAllUserSessions(id);
  }

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: 'admin_user.update',
    entityType: 'admin_users',
    entityId: id,
    beforeData: before,
    afterData: { ...after, password_changed: Boolean(nextHash) },
  });

  return after;
}
