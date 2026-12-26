import { NextRequest } from 'next/server';
import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';
import { requireAdminAuth } from '@/lib/security/session';
import { addonInputSchema } from '@/lib/validation/schemas';
import { createAddon, listAddons } from '@/services/catalog.service';

export async function GET(request: NextRequest) {
  const auth = await requireAdminAuth(request, 'catalog.read');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const addons = await listAddons(false);
    return jsonNoStore({ addons });
  } catch (err) {
    return handleApiError(err, 'تعذر جلب الإضافات.');
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminAuth(request, 'catalog.write');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const body = await request.json();
    const parsed = addonInputSchema.parse(body);
    const addon = await createAddon(parsed, { id: auth.user.id, email: auth.user.email });
    return jsonNoStore({ addon }, { status: 201 });
  } catch (err) {
    return handleApiError(err, 'تعذر إنشاء الإضافة.');
  }
}
