import { NextRequest } from 'next/server';
import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';
import { requireAdminAuth } from '@/lib/security/session';
import { getOrdersReportsSummary } from '@/services/orders.service';
import { getStoreSettings } from '@/services/settings.service';

export async function GET(request: NextRequest) {
  const auth = await requireAdminAuth(request, 'dashboard.read');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const [summary, settings] = await Promise.all([
      getOrdersReportsSummary(),
      getStoreSettings(),
    ]);
    return jsonNoStore({
      summary,
      currency: settings.currency_config,
    });
  } catch (err) {
    return handleApiError(err, 'تعذر تحميل المؤشرات والتقارير.');
  }
}
