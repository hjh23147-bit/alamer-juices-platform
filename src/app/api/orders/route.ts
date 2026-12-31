import { NextRequest } from 'next/server';
import { isDatabaseUnavailableError } from '@/lib/db/pool';
import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';
import { createOrderSchema } from '@/lib/validation/schemas';
import { createOrder } from '@/services/orders.service';

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`orders:create:${ip}`, 20, 60_000);
    if (!rl.allowed) {
      return jsonNoStore(
        { error: 'تم إرسال طلبات كثيرة خلال وقت قصير. يرجى الانتظار قليلاً والمحاولة مجدداً.' },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
      );
    }

    const body = await request.json();
    const parsed = createOrderSchema.parse(body);
    const result = await createOrder(parsed);

    return jsonNoStore(
      {
        order: result.order,
        deduplicated: result.deduplicated,
      },
      { status: result.deduplicated ? 200 : 201 }
    );
  } catch (err) {
    if (isDatabaseUnavailableError(err)) {
      return jsonNoStore(
        {
          error:
            'قاعدة البيانات غير متصلة حالياً. يمكنك إرسال الطلب مباشرة عبر واتساب باستخدام الأزرار أدناه.',
          code: 'DB_UNAVAILABLE',
        },
        { status: 503 }
      );
    }
    return handleApiError(err, 'تعذر إنشاء الطلب حالياً. يرجى المحاولة مرة أخرى.');
  }
}
