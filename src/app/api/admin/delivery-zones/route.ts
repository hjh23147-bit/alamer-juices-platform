import { NextRequest } from 'next/server';
import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';
import { requireAdminAuth } from '@/lib/security/session';
import { deliveryZoneInputSchema } from '@/lib/validation/schemas';
import { createDeliveryZone, listDeliveryZones } from '@/services/delivery.service';

export async function GET(request: NextRequest) {
  const auth = await requireAdminAuth(request, 'delivery.read');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const zones = await listDeliveryZones(false);
    return jsonNoStore({ zones });
  } catch (err) {
    return handleApiError(err, 'تعذر جلب مناطق التوصيل.');
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminAuth(request, 'delivery.write');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const body = await request.json();
    const parsed = deliveryZoneInputSchema.parse(body);
    const zone = await createDeliveryZone(parsed, { id: auth.user.id, email: auth.user.email });
    return jsonNoStore({ zone }, { status: 201 });
  } catch (err) {
    return handleApiError(err, 'تعذر إضافة منطقة التوصيل.');
  }
}
