import { NextRequest } from 'next/server';
import { jsonNoStore } from '@/lib/security/headers';
import {
  clearSessionCookies,
  invalidateAllUserSessions,
  requireAdminAuth,
} from '@/lib/security/session';
import { recordAuditLog } from '@/services/audit.service';

export async function POST(request: NextRequest) {
  const auth = await requireAdminAuth(request);
  if ('error' in auth) {
    await clearSessionCookies();
    return jsonNoStore({ error: auth.error }, { status: auth.status });
  }

  // Mandatory security rule: invalidate ALL active sessions for the user on logout
  await invalidateAllUserSessions(auth.user.id);
  await clearSessionCookies();

  await recordAuditLog({
    actorUserId: auth.user.id,
    actorEmail: auth.user.email,
    action: 'auth.logout',
    entityType: 'admin_users',
    entityId: auth.user.id,
  });

  return jsonNoStore({ ok: true });
}
