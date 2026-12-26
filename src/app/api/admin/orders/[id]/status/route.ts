import { NextRequest } from 'next/server';
import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';
import { requireAdminAuth } from '@/lib/security/session';
import { orderStatusUpdateSchema, uuidSchema } from '@/lib/validation/schemas';
import { updateOrderStatus } from '@/services/orders.service';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminAuth(request, 'orders.update_status');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const { id } = await context.params;
    const validId = uuidSchema.parse(id);
    const body = await request.json();
    const parsed = orderStatusUpdateSchema.parse(body);

    const order = await updateOrderStatus({
      orderId: validId,
      newStatus: parsed.status,
      note: parsed.note,
      actor: {
        id: auth.user.id,
        fullName: auth.user.fullName,
        email: auth.user.email,
      },
    });

    return jsonNoStore({ order });
  } catch (err) {
    return handleApiError(err, 'تعذر تحديث حالة الطلب.');
  }
}
