import { NextRequest } from 'next/server';
import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';
import { requireAdminAuth } from '@/lib/security/session';
import { convertOrderToInvoiceSchema, uuidSchema } from '@/lib/validation/schemas';
import { convertOrderToSalesInvoice } from '@/services/orders.service';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminAuth(request, 'cashier.invoice');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const { id } = await context.params;
    const validId = uuidSchema.parse(id);
    const body = await request.json();
    const parsed = convertOrderToInvoiceSchema.parse(body);

    const result = await convertOrderToSalesInvoice({
      orderId: validId,
      paymentMethod: parsed.payment_method,
      collectedAmount: parsed.collected_amount,
      notes: parsed.notes,
      actor: {
        id: auth.user.id,
        fullName: auth.user.fullName,
        email: auth.user.email,
      },
    });

    return jsonNoStore(result, { status: result.alreadyInvoiced ? 200 : 201 });
  } catch (err) {
    return handleApiError(err, 'تعذر تحويل الطلب إلى فاتورة بيع.');
  }
}
