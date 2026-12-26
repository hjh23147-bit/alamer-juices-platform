import { NextRequest } from 'next/server';
import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';
import { requireAdminAuth } from '@/lib/security/session';
import { adminUserUpdateSchema, uuidSchema } from '@/lib/validation/schemas';
import { updateAdminUser } from '@/services/auth.service';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminAuth(request, 'users.write');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const { id } = await context.params;
    const validId = uuidSchema.parse(id);
    const body = await request.json();
    const parsed = adminUserUpdateSchema.parse(body);
    const user = await updateAdminUser(validId, parsed, {
      id: auth.user.id,
      email: auth.user.email,
    });
    return jsonNoStore({ user });
  } catch (err) {
    return handleApiError(err, 'تعذر تحديث حساب المستخدم.');
  }
}
