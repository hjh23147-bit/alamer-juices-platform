import { NextRequest } from 'next/server';
import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';
import { listPublicProducts } from '@/services/catalog.service';

export async function GET(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`products:get:${ip}`, 120, 60_000);
    if (!rl.allowed) {
      return jsonNoStore({ error: 'تم تجاوز حد الطلبات المؤقت.' }, { status: 429 });
    }

    const sp = request.nextUrl.searchParams;
    const minPriceRaw = sp.get('minPrice');
    const maxPriceRaw = sp.get('maxPrice');
    const sortRaw = sp.get('sort') ?? 'default';
    const validSorts = new Set(['popular', 'price_asc', 'price_desc', 'newest', 'default']);

    const products = await listPublicProducts({
      search: sp.get('search') ?? undefined,
      categorySlug: sp.get('category') ?? undefined,
      availableOnly: sp.get('availableOnly') === 'true',
      featuredOnly: sp.get('featured') === 'true',
      minPrice: minPriceRaw ? Number(minPriceRaw) : undefined,
      maxPrice: maxPriceRaw ? Number(maxPriceRaw) : undefined,
      sort: validSorts.has(sortRaw)
        ? (sortRaw as 'popular' | 'price_asc' | 'price_desc' | 'newest' | 'default')
        : 'default',
    });

    return jsonNoStore({ products });
  } catch (err) {
    return handleApiError(err, 'تعذر جلب المنتجات.');
  }
}
