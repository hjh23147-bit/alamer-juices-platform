import { NextRequest } from 'next/server';
import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';
import { requireAdminAuth } from '@/lib/security/session';
import { productInputSchema } from '@/lib/validation/schemas';
import { createProduct, listAdminProducts } from '@/services/catalog.service';

export async function GET(request: NextRequest) {
  const auth = await requireAdminAuth(request, 'catalog.read');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const sp = request.nextUrl.searchParams;
    const products = await listAdminProducts({
      search: sp.get('search') ?? undefined,
      categoryId: sp.get('categoryId') ?? undefined,
      status: sp.get('status') ?? undefined,
      needsReviewOnly: sp.get('needsReview') === 'true',
    });
    return jsonNoStore({ products });
  } catch (err) {
    return handleApiError(err, 'تعذر جلب المنتجات.');
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminAuth(request, 'catalog.write');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const body = await request.json();
    const parsed = productInputSchema.parse(body);
    const product = await createProduct(parsed, { id: auth.user.id, email: auth.user.email });
    return jsonNoStore({ product }, { status: 201 });
  } catch (err) {
    return handleApiError(err, 'تعذر إنشاء المنتج.');
  }
}
