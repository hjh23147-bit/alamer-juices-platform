import { NextRequest } from 'next/server';
import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';
import { requireAdminAuth } from '@/lib/security/session';
import { offerInputSchema, uuidSchema } from '@/lib/validation/schemas';
import { deleteOffer, updateOffer } from '@/services/catalog.service';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminAuth(request, 'offers.write');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const { id } = await context.params;
    const validId = uuidSchema.parse(id);
    const body = await request.json();
    const parsed = offerInputSchema.parse(body);
    const offer = await updateOffer(validId, parsed, { id: auth.user.id, email: auth.user.email });
    return jsonNoStore({ offer });
  } catch (err) {
    return handleApiError(err, 'تعذر تحديث العرض.');
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminAuth(request, 'offers.write');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const { id } = await context.params;
    const validId = uuidSchema.parse(id);
    await deleteOffer(validId, { id: auth.user.id, email: auth.user.email });
    return jsonNoStore({ ok: true });
  } catch (err) {
    return handleApiError(err, 'تعذر حذف العرض.');
  }
}
