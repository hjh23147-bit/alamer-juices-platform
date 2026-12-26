import { NextRequest } from 'next/server';
import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';
import { getPublicProductBySlug } from '@/services/catalog.service';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const product = await getPublicProductBySlug(decodeURIComponent(slug));
    if (!product) {
      return jsonNoStore({ error: 'المنتج غير موجود.' }, { status: 404 });
    }
    return jsonNoStore({ product });
  } catch (err) {
    return handleApiError(err, 'تعذر جلب تفاصيل المنتج.');
  }
}
