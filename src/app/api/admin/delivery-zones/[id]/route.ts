import { NextRequest } from 'next/server';
import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';
import { requireAdminAuth } from '@/lib/security/session';
import { deliveryZoneInputSchema, uuidSchema } from '@/lib/validation/schemas';
import { deleteDeliveryZone, updateDeliveryZone } from '@/services/delivery.service';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminAuth(request, 'delivery.write');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const { id } = await context.params;
    const validId = uuidSchema.parse(id);
    const body = await request.json();
    const parsed = deliveryZoneInputSchema.partial().parse(body);
    const zone = await updateDeliveryZone(validId, parsed, {
      id: auth.user.id,
      email: auth.user.email,
    });
    return jsonNoStore({ zone });
  } catch (err) {
    return handleApiError(err, 'تعذر تحديث منطقة التوصيل.');
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminAuth(request, 'delivery.write');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const { id } = await context.params;
    const validId = uuidSchema.parse(id);
    await deleteDeliveryZone(validId, { id: auth.user.id, email: auth.user.email });
    return jsonNoStore({ ok: true });
  } catch (err) {
    return handleApiError(err, 'تعذر حذف منطقة التوصيل.');
  }
}
