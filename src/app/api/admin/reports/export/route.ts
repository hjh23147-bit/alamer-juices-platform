import { NextRequest, NextResponse } from 'next/server';
import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';
import { requireAdminAuth } from '@/lib/security/session';
import { exportOrdersCsv } from '@/services/orders.service';
import { recordAuditLog } from '@/services/audit.service';

export async function GET(request: NextRequest) {
  const auth = await requireAdminAuth(request, 'reports.export');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const sp = request.nextUrl.searchParams;
    const csv = await exportOrdersCsv({
      status: sp.get('status') ?? undefined,
      fulfillment: sp.get('fulfillment') ?? undefined,
      dateFrom: sp.get('dateFrom') ?? undefined,
      dateTo: sp.get('dateTo') ?? undefined,
    });

    await recordAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      action: 'orders.export_csv',
      entityType: 'orders',
    });

    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="alamer-orders-${new Date().toISOString().slice(0, 10)}.csv"`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store, no-cache, must-revalidate, private',
      },
    });
  } catch (err) {
    return handleApiError(err, 'تعذر تصدير ملف CSV.');
  }
}
