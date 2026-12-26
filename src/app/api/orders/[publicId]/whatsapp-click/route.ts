import { NextRequest } from 'next/server';
import { z } from 'zod';
import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';
import { recordWhatsAppClick } from '@/services/orders.service';

const clickSchema = z.object({
  contact_id: z.string().uuid(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ publicId: string }> }
) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`orders:wa-click:${ip}`, 40, 60_000);
    if (!rl.allowed) {
      return jsonNoStore({ error: 'تم تجاوز الحد المسموح.' }, { status: 429 });
    }

    const { publicId } = await context.params;
    const body = await request.json();
    const { contact_id } = clickSchema.parse(body);

    const ok = await recordWhatsAppClick(publicId, contact_id);
    if (!ok) {
      return jsonNoStore({ error: 'الطلب أو رقم واتساب غير صالح.' }, { status: 404 });
    }

    return jsonNoStore({ ok: true });
  } catch (err) {
    return handleApiError(err, 'تعذر تسجيل اختيار واتساب.');
  }
}
