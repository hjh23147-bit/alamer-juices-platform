import { NextRequest } from 'next/server';
import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';
import { requireAdminAuth } from '@/lib/security/session';
import { orderInternalNotesSchema, uuidSchema } from '@/lib/validation/schemas';
import { updateOrderInternalNotes } from '@/services/orders.service';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminAuth(request, 'orders.internal_notes');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const { id } = await context.params;
    const validId = uuidSchema.parse(id);
    const body = await request.json();
    const parsed = orderInternalNotesSchema.parse(body);

    const order = await updateOrderInternalNotes({
      orderId: validId,
      internalNotes: parsed.internal_notes,
      actor: { id: auth.user.id, email: auth.user.email },
    });

    return jsonNoStore({ order });
  } catch (err) {
    return handleApiError(err, 'تعذر حفظ الملاحظات الداخلية.');
  }
}
