import { NextRequest } from 'next/server';
import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';
import { requireAdminAuth } from '@/lib/security/session';
import { offerInputSchema } from '@/lib/validation/schemas';
import { createOffer, listOffers } from '@/services/catalog.service';

export async function GET(request: NextRequest) {
  const auth = await requireAdminAuth(request, 'offers.read');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const offers = await listOffers(false);
    return jsonNoStore({ offers });
  } catch (err) {
    return handleApiError(err, 'تعذر جلب العروض.');
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminAuth(request, 'offers.write');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const body = await request.json();
    const parsed = offerInputSchema.parse(body);
    const offer = await createOffer(parsed, { id: auth.user.id, email: auth.user.email });
    return jsonNoStore({ offer }, { status: 201 });
  } catch (err) {
    return handleApiError(err, 'تعذر إنشاء العرض.');
  }
}
