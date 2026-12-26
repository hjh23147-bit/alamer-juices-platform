import { NextRequest } from 'next/server';
import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';
import { requireAdminAuth } from '@/lib/security/session';
import { listAdminOrders } from '@/services/orders.service';

export async function GET(request: NextRequest) {
  const auth = await requireAdminAuth(request, 'orders.read');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const sp = request.nextUrl.searchParams;
    const result = await listAdminOrders({
      search: sp.get('search') ?? undefined,
      status: sp.get('status') ?? undefined,
      fulfillment: sp.get('fulfillment') ?? undefined,
      whatsappContactId: sp.get('whatsappContactId') ?? undefined,
      dateFrom: sp.get('dateFrom') ?? undefined,
      dateTo: sp.get('dateTo') ?? undefined,
      limit: sp.get('limit') ? Number(sp.get('limit')) : 50,
      offset: sp.get('offset') ? Number(sp.get('offset')) : 0,
    });
    return jsonNoStore(result);
  } catch (err) {
    return handleApiError(err, 'تعذر جلب الطلبات.');
  }
}
