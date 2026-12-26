import { NextRequest } from 'next/server';
import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';
import { requireAdminAuth } from '@/lib/security/session';
import { uuidSchema } from '@/lib/validation/schemas';
import { getAdminOrderById } from '@/services/orders.service';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminAuth(request, 'orders.read');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const { id } = await context.params;
    const validId = uuidSchema.parse(id);
    const order = await getAdminOrderById(validId);
    if (!order) return jsonNoStore({ error: 'الطلب غير موجود.' }, { status: 404 });
    return jsonNoStore({ order });
  } catch (err) {
    return handleApiError(err, 'تعذر جلب تفاصيل الطلب.');
  }
}
