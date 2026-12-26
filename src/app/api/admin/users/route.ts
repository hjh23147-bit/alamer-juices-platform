import { NextRequest } from 'next/server';
import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';
import { requireAdminAuth } from '@/lib/security/session';
import { adminUserCreateSchema } from '@/lib/validation/schemas';
import { createAdminUser, listAdminUsers } from '@/services/auth.service';

export async function GET(request: NextRequest) {
  const auth = await requireAdminAuth(request, 'users.read');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const users = await listAdminUsers();
    return jsonNoStore({ users });
  } catch (err) {
    return handleApiError(err, 'تعذر جلب حسابات الإدارة.');
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminAuth(request, 'users.write');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const body = await request.json();
    const parsed = adminUserCreateSchema.parse(body);
    const user = await createAdminUser(parsed, { id: auth.user.id, email: auth.user.email });
    return jsonNoStore({ user }, { status: 201 });
  } catch (err) {
    return handleApiError(err, 'تعذر إنشاء حساب المستخدم.');
  }
}
