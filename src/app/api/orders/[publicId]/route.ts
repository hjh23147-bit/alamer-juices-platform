import { NextRequest } from 'next/server';
import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';
import { getPublicOrderConfirmation } from '@/services/orders.service';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ publicId: string }> }
) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`orders:public:${ip}`, 60, 60_000);
    if (!rl.allowed) {
      return jsonNoStore({ error: 'تم تجاوز الحد المسموح.' }, { status: 429 });
    }

    const { publicId } = await context.params;
    const data = await getPublicOrderConfirmation(publicId);
    if (!data) {
      return jsonNoStore({ error: 'لم يتم العثور على الطلب.' }, { status: 404 });
    }
    return jsonNoStore(data);
  } catch (err) {
    return handleApiError(err, 'تعذر عرض تفاصيل الطلب.');
  }
}
