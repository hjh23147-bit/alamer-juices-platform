import { NextRequest } from 'next/server';
import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';
import { requireAdminAuth } from '@/lib/security/session';
import { listAuditLogs } from '@/services/audit.service';

export async function GET(request: NextRequest) {
  const auth = await requireAdminAuth(request, 'audit.read');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const sp = request.nextUrl.searchParams;
    const result = await listAuditLogs({
      entityType: sp.get('entityType') ?? undefined,
      limit: sp.get('limit') ? Number(sp.get('limit')) : 60,
      offset: sp.get('offset') ? Number(sp.get('offset')) : 0,
    });
    return jsonNoStore(result);
  } catch (err) {
    return handleApiError(err, 'تعذر جلب سجل التدقيق.');
  }
}
