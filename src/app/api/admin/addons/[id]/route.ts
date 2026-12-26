import { NextRequest } from 'next/server';
import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';
import { requireAdminAuth } from '@/lib/security/session';
import { addonInputSchema, uuidSchema } from '@/lib/validation/schemas';
import { deleteAddon, updateAddon } from '@/services/catalog.service';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminAuth(request, 'catalog.write');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const { id } = await context.params;
    const validId = uuidSchema.parse(id);
    const body = await request.json();
    const parsed = addonInputSchema.partial().parse(body);
    const addon = await updateAddon(validId, parsed, { id: auth.user.id, email: auth.user.email });
    return jsonNoStore({ addon });
  } catch (err) {
    return handleApiError(err, 'تعذر تحديث الإضافة.');
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminAuth(request, 'catalog.write');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const { id } = await context.params;
    const validId = uuidSchema.parse(id);
    await deleteAddon(validId, { id: auth.user.id, email: auth.user.email });
    return jsonNoStore({ ok: true });
  } catch (err) {
    return handleApiError(err, 'تعذر حذف الإضافة.');
  }
}
