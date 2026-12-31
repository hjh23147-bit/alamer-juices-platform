import crypto from 'crypto';
import { cookies } from 'next/headers';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { isDatabaseUnavailableError, query, withTransaction } from '@/lib/db/pool';
import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';

const CART_COOKIE = 'alamer_cart_token';

const syncCartBodySchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        variantId: z.string().uuid().nullable().optional(),
        quantity: z.coerce.number().int().min(1).max(200),
        weightGrams: z.coerce.number().int().min(50).max(50000).nullable().optional(),
        addons: z
          .array(
            z.object({
              addonId: z.string().uuid(),
              nameAr: z.string(),
              price: z.number(),
              quantity: z.number().int().min(1),
            })
          )
          .default([]),
        notes: z.string().max(300).default(''),
      })
    )
    .max(50),
});

async function getOrCreateCartToken(): Promise<string> {
  const cookieStore = await cookies();
  let token = cookieStore.get(CART_COOKIE)?.value;
  if (!token || token.length < 24) {
    token = crypto.randomBytes(24).toString('hex');
    const isHttps = (process.env.NEXT_PUBLIC_APP_URL ?? '').startsWith('https://');
    cookieStore.set(CART_COOKIE, token, {
      httpOnly: true,
      secure: isHttps || process.env.FORCE_SECURE_COOKIES === 'true',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 14, // 14 days
    });
  }
  return token;
}

export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(CART_COOKIE)?.value;
    if (!token) return jsonNoStore({ items: [] });

    const res = await query(
      `SELECT ci.product_id, ci.variant_id, ci.quantity, ci.weight_grams, ci.addons_json, ci.notes,
              p.slug, p.name_ar, p.item_code, p.base_price, p.pricing_mode, p.min_quantity, p.max_quantity, p.image_urls,
              pv.name AS variant_name, pv.price AS variant_price
       FROM carts c
       JOIN cart_items ci ON ci.cart_id = c.id
       JOIN products p ON p.id = ci.product_id
       LEFT JOIN product_variants pv ON pv.id = ci.variant_id
       WHERE c.cart_token = $1 AND p.publication_status = 'published'
       ORDER BY ci.created_at ASC`,
      [token]
    );

    return jsonNoStore({
      items: res.rows.map((r) => ({
        productId: String(r.product_id),
        productSlug: String(r.slug),
        itemCode: r.item_code ? String(r.item_code) : null,
        productNameAr: String(r.name_ar),
        pricingMode: (r.pricing_mode as 'fixed' | 'by_gram' | 'cashier_priced') ?? 'fixed',
        weightGrams: r.weight_grams !== null && r.weight_grams !== undefined ? Number(r.weight_grams) : null,
        imageUrl:
          Array.isArray(r.image_urls) && r.image_urls[0] && typeof r.image_urls[0] === 'object'
            ? String((r.image_urls[0] as { thumbUrl?: string; url?: string }).thumbUrl || (r.image_urls[0] as { url?: string }).url || '')
            : null,
        variantId: r.variant_id ? String(r.variant_id) : null,
        variantName: r.variant_name ? String(r.variant_name) : null,
        unitPrice:
          r.pricing_mode === 'by_gram' || r.pricing_mode === 'cashier_priced'
            ? 0
            : r.variant_price !== null
            ? Number(r.variant_price)
            : Number(r.base_price ?? 0),
        quantity: Number(r.quantity),
        minQuantity: Number(r.min_quantity ?? 1),
        maxQuantity: Number(r.max_quantity ?? 50),
        addons: Array.isArray(r.addons_json) ? r.addons_json : [],
        notes: String(r.notes ?? ''),
      })),
    });
  } catch (err) {
    if (isDatabaseUnavailableError(err)) {
      return jsonNoStore({ items: [] });
    }
    return handleApiError(err, 'تعذر استرجاع السلة.');
  }
}

export async function POST(request: NextRequest) {
  try {
    const token = await getOrCreateCartToken();
    const body = await request.json();
    const parsed = syncCartBodySchema.parse(body);

    await withTransaction(async (client) => {
      const cartRes = await client.query<{ id: string }>(
        `INSERT INTO carts (cart_token) VALUES ($1)
         ON CONFLICT (cart_token) DO UPDATE SET updated_at = NOW()
         RETURNING id`,
        [token]
      );
      const cartId = cartRes.rows[0]!.id;
      await client.query(`DELETE FROM cart_items WHERE cart_id = $1`, [cartId]);

      for (const item of parsed.items) {
        await client.query(
          `INSERT INTO cart_items (cart_id, product_id, variant_id, quantity, weight_grams, addons_json, notes)
           VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)`,
          [
            cartId,
            item.productId,
            item.variantId ?? null,
            item.quantity,
            item.weightGrams ?? null,
            JSON.stringify(item.addons ?? []),
            item.notes ?? '',
          ]
        );
      }
    });

    return jsonNoStore({ ok: true });
  } catch (err) {
    if (isDatabaseUnavailableError(err)) {
      return jsonNoStore({ ok: true, localOnly: true });
    }
    return handleApiError(err, 'تعذر مزامنة السلة.');
  }
}
