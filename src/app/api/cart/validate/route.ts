import { NextRequest } from 'next/server';
import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';
import { cartValidateSchema } from '@/lib/validation/schemas';
import { validateCartOnServer } from '@/services/orders.service';

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`cart:validate:${ip}`, 60, 60_000);
    if (!rl.allowed) {
      return jsonNoStore(
        { error: 'عدد محاولات التحقق مرتفع جداً. يرجى الانتظار قليلاً.' },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
      );
    }

    const body = await request.json();
    const parsed = cartValidateSchema.parse(body);
    const result = await validateCartOnServer(parsed);
    return jsonNoStore(result);
  } catch (err) {
    return handleApiError(err, 'تعذر التحقق من محتويات السلة.');
  }
}
