import { isDatabaseUnavailableError, query, withTransaction } from '@/lib/db/pool';
import { getFallbackCategories, getFallbackProducts } from '@/lib/catalog/fallback';
import { type ActiveOfferRule, type DiscountType } from '@/lib/pricing/engine';
import { normalizeArabicSearch, slugify } from '@/lib/utils/arabic';
import { recordAuditLog } from './audit.service';

export interface CategoryRecord {
  id: string;
  name_ar: string;
  name_en: string | null;
  slug: string;
  description: string | null;
  image_url: string | null;
  source_image?: string | null;
  sort_order: number;
  is_published: boolean;
  is_archived: boolean;
  product_count?: number;
  published_product_count?: number;
  created_at: string;
  updated_at: string;
}

export interface ProductImage {
  url: string;
  alt: string;
  thumbUrl?: string;
}

export interface ProductVariantRecord {
  id: string;
  product_id: string;
  name: string;
  price: number;
  is_available: boolean;
  sort_order: number;
}

export interface AddonRecord {
  id: string;
  name_ar: string;
  price: number;
  is_active: boolean;
  is_required?: boolean;
  max_select?: number;
  sort_order?: number;
}

export interface ProductRecord {
  id: string;
  category_id: string;
  category_name_ar?: string;
  category_slug?: string;
  item_code: string | null;
  source_image?: string | null;
  needs_review?: boolean;
  review_reason?: string | null;
  raw_price_text?: string | null;
  name_ar: string;
  name_en: string | null;
  slug: string;
  description: string | null;
  base_price: number | null;
  pricing_mode: 'fixed' | 'by_gram' | 'cashier_priced';
  currency: string;
  image_urls: ProductImage[];
  availability_status: 'available' | 'unavailable';
  publication_status: 'draft' | 'published' | 'unavailable' | 'archived';
  promo_badge: string | null;
  min_quantity: number;
  max_quantity: number;
  is_featured: boolean;
  sort_order: number;
  variants: ProductVariantRecord[];
  addons: AddonRecord[];
  active_offer?: {
    id: string;
    title: string;
    discount_type: DiscountType;
    discount_value: number;
    ends_at: string;
  } | null;
  order_count?: number;
  created_at: string;
  updated_at: string;
}

export interface OfferRecord {
  id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  discount_type: DiscountType;
  discount_value: number;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
  product_ids: string[];
  category_ids: string[];
  is_currently_running: boolean;
  created_at: string;
  updated_at: string;
}

// ---------- Categories ----------

export async function listCategories(options: { publicOnly?: boolean } = {}): Promise<CategoryRecord[]> {
  try {
    const where = options.publicOnly ? `WHERE c.is_published = TRUE AND c.is_archived = FALSE` : '';
    const res = await query(
      `SELECT
         c.*,
         COUNT(p.id)::int AS product_count,
         COUNT(p.id) FILTER (WHERE p.publication_status = 'published')::int AS published_product_count
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id
       ${where}
       GROUP BY c.id
       ORDER BY c.sort_order ASC, c.created_at ASC`
    );
    return res.rows.map((r) => ({
      id: String(r.id),
      name_ar: String(r.name_ar),
      name_en: r.name_en ? String(r.name_en) : null,
      slug: String(r.slug),
      description: r.description ? String(r.description) : null,
      image_url: r.image_url ? String(r.image_url) : null,
      sort_order: Number(r.sort_order),
      is_published: Boolean(r.is_published),
      is_archived: Boolean(r.is_archived),
      product_count: Number(r.product_count ?? 0),
      published_product_count: Number(r.published_product_count ?? 0),
      created_at: String(r.created_at),
      updated_at: String(r.updated_at),
    }));
  } catch (err) {
    if (options.publicOnly && isDatabaseUnavailableError(err)) {
      return getFallbackCategories();
    }
    throw err;
  }
}

export async function getCategoryBySlug(slug: string, publicOnly = true): Promise<CategoryRecord | null> {
  try {
    const where = publicOnly
      ? `WHERE slug = $1 AND is_published = TRUE AND is_archived = FALSE`
      : `WHERE slug = $1`;
    const res = await query(`SELECT * FROM categories ${where}`, [slug]);
    const r = res.rows[0];
    if (!r) return null;
    return {
      id: String(r.id),
      name_ar: String(r.name_ar),
      name_en: r.name_en ? String(r.name_en) : null,
      slug: String(r.slug),
      description: r.description ? String(r.description) : null,
      image_url: r.image_url ? String(r.image_url) : null,
      sort_order: Number(r.sort_order),
      is_published: Boolean(r.is_published),
      is_archived: Boolean(r.is_archived),
      created_at: String(r.created_at),
      updated_at: String(r.updated_at),
    };
  } catch (err) {
    if (publicOnly && isDatabaseUnavailableError(err)) {
      return getFallbackCategories().find((c) => c.slug === slug) ?? null;
    }
    throw err;
  }
}

export async function createCategory(
  data: {
    name_ar: string;
    name_en?: string | null;
    slug?: string;
    description?: string | null;
    image_url?: string | null;
    sort_order: number;
    is_published: boolean;
    is_archived: boolean;
  },
  actor: { id: string; email: string }
): Promise<CategoryRecord> {
  const finalSlug = slugify(data.slug || data.name_en || data.name_ar);
  const res = await query(
    `INSERT INTO categories (name_ar, name_en, slug, description, image_url, sort_order, is_published, is_archived)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [
      data.name_ar,
      data.name_en ?? null,
      finalSlug,
      data.description ?? null,
      data.image_url ?? null,
      data.sort_order,
      data.is_archived ? false : data.is_published,
      data.is_archived,
    ]
  );
  const row = res.rows[0]!;
  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: 'category.create',
    entityType: 'categories',
    entityId: String(row.id),
    afterData: row,
  });
  return {
    id: String(row.id),
    name_ar: String(row.name_ar),
    name_en: row.name_en ? String(row.name_en) : null,
    slug: String(row.slug),
    description: row.description ? String(row.description) : null,
    image_url: row.image_url ? String(row.image_url) : null,
    sort_order: Number(row.sort_order),
    is_published: Boolean(row.is_published),
    is_archived: Boolean(row.is_archived),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export async function updateCategory(
  id: string,
  data: Partial<{
    name_ar: string;
    name_en: string | null;
    slug: string;
    description: string | null;
    image_url: string | null;
    sort_order: number;
    is_published: boolean;
    is_archived: boolean;
  }>,
  actor: { id: string; email: string }
): Promise<CategoryRecord> {
  const existingRes = await query(`SELECT * FROM categories WHERE id = $1`, [id]);
  const before = existingRes.rows[0];
  if (!before) throw new Error('القسم غير موجود.');

  const nextArchived = data.is_archived ?? Boolean(before.is_archived);
  const nextPublished = nextArchived ? false : (data.is_published ?? Boolean(before.is_published));

  const res = await query(
    `UPDATE categories
     SET name_ar = $1, name_en = $2, slug = $3, description = $4, image_url = $5,
         sort_order = $6, is_published = $7, is_archived = $8
     WHERE id = $9
     RETURNING *`,
    [
      data.name_ar ?? before.name_ar,
      data.name_en !== undefined ? data.name_en : before.name_en,
      data.slug ? slugify(data.slug) : before.slug,
      data.description !== undefined ? data.description : before.description,
      data.image_url !== undefined ? data.image_url : before.image_url,
      data.sort_order ?? before.sort_order,
      nextPublished,
      nextArchived,
      id,
    ]
  );
  const after = res.rows[0]!;
  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: 'category.update',
    entityType: 'categories',
    entityId: id,
    beforeData: before,
    afterData: after,
  });

  return {
    id: String(after.id),
    name_ar: String(after.name_ar),
    name_en: after.name_en ? String(after.name_en) : null,
    slug: String(after.slug),
    description: after.description ? String(after.description) : null,
    image_url: after.image_url ? String(after.image_url) : null,
    sort_order: Number(after.sort_order),
    is_published: Boolean(after.is_published),
    is_archived: Boolean(after.is_archived),
    created_at: String(after.created_at),
    updated_at: String(after.updated_at),
  };
}

export async function deleteCategory(
  id: string,
  actor: { id: string; email: string }
): Promise<void> {
  const beforeRes = await query(`SELECT * FROM categories WHERE id = $1`, [id]);
  const before = beforeRes.rows[0];
  if (!before) throw new Error('القسم غير موجود.');

  // FR-002: Prevent deleting a category linked to published or existing products
  const prodRes = await query<{ count: string; pub_count: string }>(
    `SELECT
       COUNT(*)::text AS count,
       COUNT(*) FILTER (WHERE publication_status = 'published')::text AS pub_count
     FROM products WHERE category_id = $1`,
    [id]
  );
  const totalLinked = Number(prodRes.rows[0]?.count ?? 0);
  const pubLinked = Number(prodRes.rows[0]?.pub_count ?? 0);
  if (pubLinked > 0) {
    throw new Error('لا يمكن حذف قسم مرتبط بمنتجات منشورة. يرجى نقل المنتجات أو أرشفة القسم بدلاً من ذلك.');
  }
  if (totalLinked > 0) {
    throw new Error('لا يمكن حذف قسم يحتوي على منتجات مسجلة. يرجى نقل المنتجات أولاً أو أرشفة القسم.');
  }

  await query(`DELETE FROM categories WHERE id = $1`, [id]);
  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: 'category.delete',
    entityType: 'categories',
    entityId: id,
    beforeData: before,
  });
}

// ---------- Addons ----------

export async function listAddons(activeOnly = false): Promise<AddonRecord[]> {
  const sql = activeOnly
    ? `SELECT * FROM addons WHERE is_active = TRUE ORDER BY name_ar ASC`
    : `SELECT * FROM addons ORDER BY name_ar ASC`;
  const res = await query(sql);
  return res.rows.map((r) => ({
    id: String(r.id),
    name_ar: String(r.name_ar),
    price: Number(r.price),
    is_active: Boolean(r.is_active),
  }));
}

export async function createAddon(
  data: { name_ar: string; price: number; is_active: boolean },
  actor: { id: string; email: string }
): Promise<AddonRecord> {
  const res = await query(
    `INSERT INTO addons (name_ar, price, is_active) VALUES ($1, $2, $3) RETURNING *`,
    [data.name_ar, data.price, data.is_active]
  );
  const row = res.rows[0]!;
  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: 'addon.create',
    entityType: 'addons',
    entityId: String(row.id),
    afterData: row,
  });
  return {
    id: String(row.id),
    name_ar: String(row.name_ar),
    price: Number(row.price),
    is_active: Boolean(row.is_active),
  };
}

export async function updateAddon(
  id: string,
  data: Partial<{ name_ar: string; price: number; is_active: boolean }>,
  actor: { id: string; email: string }
): Promise<AddonRecord> {
  const existingRes = await query(`SELECT * FROM addons WHERE id = $1`, [id]);
  const before = existingRes.rows[0];
  if (!before) throw new Error('الإضافة غير موجودة.');

  const res = await query(
    `UPDATE addons SET name_ar = $1, price = $2, is_active = $3 WHERE id = $4 RETURNING *`,
    [
      data.name_ar ?? before.name_ar,
      data.price ?? before.price,
      data.is_active ?? before.is_active,
      id,
    ]
  );
  const after = res.rows[0]!;
  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: 'addon.update',
    entityType: 'addons',
    entityId: id,
    beforeData: before,
    afterData: after,
  });
  return {
    id: String(after.id),
    name_ar: String(after.name_ar),
    price: Number(after.price),
    is_active: Boolean(after.is_active),
  };
}

export async function deleteAddon(id: string, actor: { id: string; email: string }): Promise<void> {
  const existingRes = await query(`SELECT * FROM addons WHERE id = $1`, [id]);
  const before = existingRes.rows[0];
  if (!before) throw new Error('الإضافة غير موجودة.');
  await query(`DELETE FROM addons WHERE id = $1`, [id]);
  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: 'addon.delete',
    entityType: 'addons',
    entityId: id,
    beforeData: before,
  });
}

// ---------- Offers ----------

export async function listOffers(activeRunningOnly = false): Promise<OfferRecord[]> {
  try {
    const where = activeRunningOnly
      ? `WHERE o.is_active = TRUE AND NOW() >= o.starts_at AND NOW() <= o.ends_at`
      : '';
    const res = await query(
      `SELECT
         o.*,
         (o.is_active = TRUE AND NOW() >= o.starts_at AND NOW() <= o.ends_at) AS is_currently_running,
         COALESCE(
           (SELECT array_agg(op.product_id) FROM offer_products op WHERE op.offer_id = o.id),
           ARRAY[]::uuid[]
         ) AS product_ids,
         COALESCE(
           (SELECT array_agg(oc.category_id) FROM offer_categories oc WHERE oc.offer_id = o.id),
           ARRAY[]::uuid[]
         ) AS category_ids
       FROM offers o
       ${where}
       ORDER BY o.starts_at DESC`
    );
    return res.rows.map((r) => ({
      id: String(r.id),
      title: String(r.title),
      description: r.description ? String(r.description) : null,
      image_url: r.image_url ? String(r.image_url) : null,
      discount_type: r.discount_type as DiscountType,
      discount_value: Number(r.discount_value),
      starts_at: new Date(r.starts_at as string).toISOString(),
      ends_at: new Date(r.ends_at as string).toISOString(),
      is_active: Boolean(r.is_active),
      product_ids: Array.isArray(r.product_ids) ? (r.product_ids as string[]) : [],
      category_ids: Array.isArray(r.category_ids) ? (r.category_ids as string[]) : [],
      is_currently_running: Boolean(r.is_currently_running),
      created_at: String(r.created_at),
      updated_at: String(r.updated_at),
    }));
  } catch (err) {
    if (activeRunningOnly && isDatabaseUnavailableError(err)) {
      return [];
    }
    throw err;
  }
}

export async function getActiveOfferRules(): Promise<ActiveOfferRule[]> {
  const running = await listOffers(true);
  return running.map((o) => ({
    id: o.id,
    title: o.title,
    discountType: o.discount_type,
    discountValue: o.discount_value,
    productIds: o.product_ids,
    categoryIds: o.category_ids,
  }));
}

export async function createOffer(
  data: {
    title: string;
    description?: string | null;
    image_url?: string | null;
    discount_type: DiscountType;
    discount_value: number;
    starts_at: string;
    ends_at: string;
    is_active: boolean;
    product_ids: string[];
    category_ids: string[];
  },
  actor: { id: string; email: string }
): Promise<OfferRecord> {
  const offerId = await withTransaction(async (client) => {
    const res = await client.query<{ id: string }>(
      `INSERT INTO offers (title, description, image_url, discount_type, discount_value, starts_at, ends_at, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id`,
      [
        data.title,
        data.description ?? null,
        data.image_url ?? null,
        data.discount_type,
        data.discount_value,
        data.starts_at,
        data.ends_at,
        data.is_active,
      ]
    );
    const id = res.rows[0]!.id;
    for (const pid of new Set(data.product_ids)) {
      await client.query(`INSERT INTO offer_products (offer_id, product_id) VALUES ($1, $2)`, [id, pid]);
    }
    for (const cid of new Set(data.category_ids)) {
      await client.query(`INSERT INTO offer_categories (offer_id, category_id) VALUES ($1, $2)`, [id, cid]);
    }
    return id;
  });

  const all = await listOffers(false);
  const created = all.find((o) => o.id === offerId)!;
  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: 'offer.create',
    entityType: 'offers',
    entityId: offerId,
    afterData: created,
  });
  return created;
}

export async function updateOffer(
  id: string,
  data: {
    title: string;
    description?: string | null;
    image_url?: string | null;
    discount_type: DiscountType;
    discount_value: number;
    starts_at: string;
    ends_at: string;
    is_active: boolean;
    product_ids: string[];
    category_ids: string[];
  },
  actor: { id: string; email: string }
): Promise<OfferRecord> {
  const allBefore = await listOffers(false);
  const before = allBefore.find((o) => o.id === id);
  if (!before) throw new Error('العرض غير موجود.');

  await withTransaction(async (client) => {
    await client.query(
      `UPDATE offers
       SET title = $1, description = $2, image_url = $3, discount_type = $4,
           discount_value = $5, starts_at = $6, ends_at = $7, is_active = $8
       WHERE id = $9`,
      [
        data.title,
        data.description ?? null,
        data.image_url ?? null,
        data.discount_type,
        data.discount_value,
        data.starts_at,
        data.ends_at,
        data.is_active,
        id,
      ]
    );
    await client.query(`DELETE FROM offer_products WHERE offer_id = $1`, [id]);
    await client.query(`DELETE FROM offer_categories WHERE offer_id = $1`, [id]);
    for (const pid of new Set(data.product_ids)) {
      await client.query(`INSERT INTO offer_products (offer_id, product_id) VALUES ($1, $2)`, [id, pid]);
    }
    for (const cid of new Set(data.category_ids)) {
      await client.query(`INSERT INTO offer_categories (offer_id, category_id) VALUES ($1, $2)`, [id, cid]);
    }
  });

  const allAfter = await listOffers(false);
  const updated = allAfter.find((o) => o.id === id)!;
  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: 'offer.update',
    entityType: 'offers',
    entityId: id,
    beforeData: before,
    afterData: updated,
  });
  return updated;
}

export async function deleteOffer(id: string, actor: { id: string; email: string }): Promise<void> {
  const all = await listOffers(false);
  const before = all.find((o) => o.id === id);
  if (!before) throw new Error('العرض غير موجود.');
  await query(`DELETE FROM offers WHERE id = $1`, [id]);
  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: 'offer.delete',
    entityType: 'offers',
    entityId: id,
    beforeData: before,
  });
}

// ---------- Products ----------

async function hydrateProducts(rawRows: Record<string, unknown>[]): Promise<ProductRecord[]> {
  if (rawRows.length === 0) return [];
  const productIds = rawRows.map((r) => String(r.id));

  const [variantsRes, addonsRes, activeOffers] = await Promise.all([
    query(
      `SELECT * FROM product_variants WHERE product_id = ANY($1::uuid[]) ORDER BY sort_order ASC, price ASC`,
      [productIds]
    ),
    query(
      `SELECT pa.product_id, pa.is_required, pa.max_select, pa.sort_order, a.id, a.name_ar, a.price, a.is_active
       FROM product_addons pa
       JOIN addons a ON a.id = pa.addon_id
       WHERE pa.product_id = ANY($1::uuid[])
       ORDER BY pa.sort_order ASC, a.name_ar ASC`,
      [productIds]
    ),
    listOffers(true),
  ]);

  const variantsByProduct = new Map<string, ProductVariantRecord[]>();
  for (const v of variantsRes.rows) {
    const pid = String(v.product_id);
    const list = variantsByProduct.get(pid) ?? [];
    list.push({
      id: String(v.id),
      product_id: pid,
      name: String(v.name),
      price: Number(v.price),
      is_available: Boolean(v.is_available),
      sort_order: Number(v.sort_order),
    });
    variantsByProduct.set(pid, list);
  }

  const addonsByProduct = new Map<string, AddonRecord[]>();
  for (const a of addonsRes.rows) {
    const pid = String(a.product_id);
    const list = addonsByProduct.get(pid) ?? [];
    list.push({
      id: String(a.id),
      name_ar: String(a.name_ar),
      price: Number(a.price),
      is_active: Boolean(a.is_active),
      is_required: Boolean(a.is_required),
      max_select: Number(a.max_select),
      sort_order: Number(a.sort_order),
    });
    addonsByProduct.set(pid, list);
  }

  return rawRows.map((r) => {
    const id = String(r.id);
    const categoryId = String(r.category_id);
    const matchingOffer = activeOffers.find(
      (o) => o.product_ids.includes(id) || o.category_ids.includes(categoryId)
    );

    const imagesRaw = Array.isArray(r.image_urls) ? r.image_urls : [];
    const imageUrls: ProductImage[] = imagesRaw
      .filter((img): img is Record<string, unknown> => Boolean(img && typeof img === 'object'))
      .map((img) => ({
        url: String(img.url ?? ''),
        alt: String(img.alt ?? r.name_ar ?? ''),
        thumbUrl: img.thumbUrl ? String(img.thumbUrl) : undefined,
      }))
      .filter((img) => img.url.length > 0);

    return {
      id,
      category_id: categoryId,
      category_name_ar: r.category_name_ar ? String(r.category_name_ar) : undefined,
      category_slug: r.category_slug ? String(r.category_slug) : undefined,
      item_code: r.item_code ? String(r.item_code) : null,
      source_image: r.source_image ? String(r.source_image) : null,
      needs_review: Boolean(r.needs_review ?? false),
      review_reason: r.review_reason ? String(r.review_reason) : null,
      raw_price_text: r.raw_price_text ? String(r.raw_price_text) : null,
      name_ar: String(r.name_ar),
      name_en: r.name_en ? String(r.name_en) : null,
      slug: String(r.slug),
      description: r.description ? String(r.description) : null,
      base_price: r.base_price !== null && r.base_price !== undefined ? Number(r.base_price) : null,
      pricing_mode: (r.pricing_mode as 'fixed' | 'by_gram' | 'cashier_priced') ?? 'fixed',
      currency: String(r.currency ?? 'YER'),
      image_urls: imageUrls,
      availability_status: (r.availability_status as 'available' | 'unavailable') ?? 'available',
      publication_status: (r.publication_status as ProductRecord['publication_status']) ?? 'draft',
      promo_badge: r.promo_badge ? String(r.promo_badge) : null,
      min_quantity: Number(r.min_quantity ?? 1),
      max_quantity: Number(r.max_quantity ?? 50),
      is_featured: Boolean(r.is_featured),
      sort_order: Number(r.sort_order ?? 0),
      variants: variantsByProduct.get(id) ?? [],
      addons: (addonsByProduct.get(id) ?? []).filter((a) => a.is_active),
      active_offer: matchingOffer
        ? {
            id: matchingOffer.id,
            title: matchingOffer.title,
            discount_type: matchingOffer.discount_type,
            discount_value: matchingOffer.discount_value,
            ends_at: matchingOffer.ends_at,
          }
        : null,
      order_count: r.order_count !== undefined ? Number(r.order_count) : undefined,
      created_at: String(r.created_at),
      updated_at: String(r.updated_at),
    };
  });
}

export async function listPublicProducts(filters: {
  search?: string;
  categorySlug?: string;
  categoryId?: string;
  availableOnly?: boolean;
  featuredOnly?: boolean;
  minPrice?: number;
  maxPrice?: number;
  sort?: 'popular' | 'price_asc' | 'price_desc' | 'newest' | 'default';
} = {}): Promise<ProductRecord[]> {
  const values: unknown[] = [];
  const where: string[] = [
    `p.publication_status = 'published'`,
    `c.is_published = TRUE`,
    `c.is_archived = FALSE`,
  ];

  if (filters.categorySlug) {
    values.push(filters.categorySlug);
    where.push(`c.slug = $${values.length}`);
  }
  if (filters.categoryId) {
    values.push(filters.categoryId);
    where.push(`p.category_id = $${values.length}`);
  }
  if (filters.availableOnly) {
    where.push(`p.availability_status = 'available'`);
  }
  if (filters.featuredOnly) {
    where.push(`p.is_featured = TRUE`);
  }

  let hydrated: ProductRecord[];
  try {
    const res = await query(
      `SELECT
         p.*,
         c.name_ar AS category_name_ar,
         c.slug AS category_slug,
         COALESCE(
           (SELECT SUM(oi.quantity)::int FROM order_items oi WHERE oi.product_id = p.id),
           0
         ) AS order_count
       FROM products p
       JOIN categories c ON c.id = p.category_id
       WHERE ${where.join(' AND ')}
       ORDER BY p.sort_order ASC, p.created_at DESC`,
      values
    );

    hydrated = await hydrateProducts(res.rows);
  } catch (err) {
    if (!isDatabaseUnavailableError(err)) throw err;
    hydrated = getFallbackProducts().filter((p) => {
      if (filters.categorySlug && p.category_slug !== filters.categorySlug) return false;
      if (filters.categoryId && p.category_id !== filters.categoryId) return false;
      if (filters.availableOnly && p.availability_status !== 'available') return false;
      if (filters.featuredOnly && !p.is_featured) return false;
      return true;
    });
  }

  // Effective display price helper (minimum available variant price or base_price)
  const effectivePrice = (prod: ProductRecord): number => {
    const availVariants = prod.variants.filter((v) => v.is_available);
    if (availVariants.length > 0) {
      return Math.min(...availVariants.map((v) => v.price));
    }
    return prod.base_price ?? 0;
  };

  if (filters.search && filters.search.trim().length > 0) {
    const needle = normalizeArabicSearch(filters.search);
    hydrated = hydrated.filter((prod) => {
      const hay = normalizeArabicSearch(
        [
          prod.item_code ?? '',
          prod.name_ar,
          prod.name_en ?? '',
          prod.description ?? '',
          prod.category_name_ar ?? '',
        ].join(' ')
      );
      return hay.includes(needle);
    });
  }

  if (filters.minPrice !== undefined && Number.isFinite(filters.minPrice)) {
    hydrated = hydrated.filter((p) => effectivePrice(p) >= filters.minPrice!);
  }
  if (filters.maxPrice !== undefined && Number.isFinite(filters.maxPrice)) {
    hydrated = hydrated.filter((p) => effectivePrice(p) <= filters.maxPrice!);
  }

  switch (filters.sort) {
    case 'popular':
      hydrated.sort((a, b) => (b.order_count ?? 0) - (a.order_count ?? 0));
      break;
    case 'price_asc':
      hydrated.sort((a, b) => effectivePrice(a) - effectivePrice(b));
      break;
    case 'price_desc':
      hydrated.sort((a, b) => effectivePrice(b) - effectivePrice(a));
      break;
    case 'newest':
      hydrated.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      break;
    default:
      break;
  }

  return hydrated;
}

export async function getPublicProductBySlug(slug: string): Promise<ProductRecord | null> {
  try {
    const res = await query(
      `SELECT p.*, c.name_ar AS category_name_ar, c.slug AS category_slug
       FROM products p
       JOIN categories c ON c.id = p.category_id
       WHERE p.slug = $1
         AND p.publication_status = 'published'
         AND c.is_published = TRUE
         AND c.is_archived = FALSE`,
      [slug]
    );
    if (res.rows.length === 0) return null;
    const list = await hydrateProducts(res.rows);
    return list[0] ?? null;
  } catch (err) {
    if (isDatabaseUnavailableError(err)) {
      return getFallbackProducts().find((p) => p.slug === slug) ?? null;
    }
    throw err;
  }
}

export async function listAdminProducts(filters: {
  search?: string;
  categoryId?: string;
  status?: string;
  needsReviewOnly?: boolean;
} = {}): Promise<ProductRecord[]> {
  const values: unknown[] = [];
  const where: string[] = [];

  if (filters.categoryId) {
    values.push(filters.categoryId);
    where.push(`p.category_id = $${values.length}`);
  }
  if (filters.status) {
    values.push(filters.status);
    where.push(`p.publication_status = $${values.length}`);
  }
  if (filters.needsReviewOnly) {
    where.push(`p.needs_review = TRUE`);
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const res = await query(
    `SELECT p.*, c.name_ar AS category_name_ar, c.slug AS category_slug
     FROM products p
     JOIN categories c ON c.id = p.category_id
     ${whereSql}
     ORDER BY p.needs_review DESC, p.sort_order ASC, p.updated_at DESC`,
    values
  );

  let list = await hydrateProducts(res.rows);
  if (filters.search && filters.search.trim()) {
    const needle = normalizeArabicSearch(filters.search);
    list = list.filter((p) =>
      normalizeArabicSearch(
        `${p.item_code ?? ''} ${p.name_ar} ${p.name_en ?? ''} ${p.slug}`
      ).includes(needle)
    );
  }
  return list;
}

export async function getAdminProductById(id: string): Promise<ProductRecord | null> {
  const res = await query(
    `SELECT p.*, c.name_ar AS category_name_ar, c.slug AS category_slug
     FROM products p
     JOIN categories c ON c.id = p.category_id
     WHERE p.id = $1`,
    [id]
  );
  if (res.rows.length === 0) return null;
  const list = await hydrateProducts(res.rows);
  return list[0] ?? null;
}

function validatePublishableProduct(data: {
  publication_status: string;
  base_price?: number | null;
  pricing_mode?: 'fixed' | 'by_gram' | 'cashier_priced';
  needs_review?: boolean;
  variants: Array<{ price: number; is_available: boolean }>;
}) {
  if (data.publication_status === 'published') {
    if (data.needs_review) {
      throw new Error(
        'لا يمكن نشر صنف ما زال في قائمة المراجعة. يرجى مراجعة بياناته وإزالة علامة المراجعة أولاً.'
      );
    }
    const mode = data.pricing_mode ?? 'fixed';
    if (mode === 'by_gram' || mode === 'cashier_priced') {
      return;
    }
    const hasValidBasePrice =
      data.base_price !== null &&
      data.base_price !== undefined &&
      Number.isFinite(data.base_price) &&
      data.base_price > 0;
    const hasValidVariant = data.variants.some((v) => Number.isFinite(v.price) && v.price > 0);
    if (!hasValidBasePrice && !hasValidVariant) {
      throw new Error(
        'لا يمكن نشر منتج بدون سعر صالح أكبر من صفر (أدخل السعر الأساسي أو أضف أحجاماً بأسعار معتمدة).'
      );
    }
  }
}

export async function createProduct(
  data: {
    category_id: string;
    item_code?: string | null;
    name_ar: string;
    name_en?: string | null;
    slug?: string;
    description?: string | null;
    base_price?: number | null;
    pricing_mode?: 'fixed' | 'by_gram' | 'cashier_priced';
    currency: string;
    image_urls: ProductImage[];
    availability_status: 'available' | 'unavailable';
    publication_status: 'draft' | 'published' | 'unavailable' | 'archived';
    promo_badge?: string | null;
    min_quantity: number;
    max_quantity: number;
    is_featured: boolean;
    sort_order: number;
    needs_review?: boolean;
    review_reason?: string | null;
    variants: Array<{ name: string; price: number; is_available: boolean; sort_order: number }>;
    addons: Array<{ addon_id: string; is_required: boolean; max_select: number; sort_order: number }>;
  },
  actor: { id: string; email: string }
): Promise<ProductRecord> {
  validatePublishableProduct(data);
  if (data.max_quantity < data.min_quantity) {
    throw new Error('الحد الأقصى للكمية يجب أن يكون أكبر من أو يساوي الحد الأدنى.');
  }

  const finalSlug = slugify(data.slug || data.name_en || data.name_ar);
  const nextNeedsReview =
    data.publication_status === 'published' ? false : Boolean(data.needs_review ?? false);

  const productId = await withTransaction(async (client) => {
    const res = await client.query<{ id: string }>(
      `INSERT INTO products (
         category_id, item_code, name_ar, name_en, slug, description, base_price, pricing_mode, currency,
         image_urls, availability_status, publication_status, promo_badge,
         min_quantity, max_quantity, is_featured, sort_order, needs_review, review_reason
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11,$12,$13,$14,$15,$16,$17,$18,$19)
       RETURNING id`,
      [
        data.category_id,
        data.item_code?.trim() || null,
        data.name_ar,
        data.name_en ?? null,
        finalSlug,
        data.description ?? null,
        data.base_price ?? null,
        data.pricing_mode ?? 'fixed',
        data.currency,
        JSON.stringify(data.image_urls ?? []),
        data.availability_status,
        data.publication_status,
        data.promo_badge ?? null,
        data.min_quantity,
        data.max_quantity,
        data.is_featured,
        data.sort_order,
        nextNeedsReview,
        nextNeedsReview ? data.review_reason ?? null : null,
      ]
    );
    const id = res.rows[0]!.id;

    // Sync normalized product_images table
    for (let i = 0; i < (data.image_urls ?? []).length; i++) {
      const img = data.image_urls[i]!;
      await client.query(
        `INSERT INTO product_images (product_id, image_url, thumb_url, alt_text, sort_order, is_primary)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [id, img.url, img.thumbUrl ?? null, img.alt ?? '', i, i === 0]
      );
    }

    for (const v of data.variants) {
      await client.query(
        `INSERT INTO product_variants (product_id, name, price, is_available, sort_order)
         VALUES ($1, $2, $3, $4, $5)`,
        [id, v.name, v.price, v.is_available, v.sort_order]
      );
    }

    for (const a of data.addons) {
      await client.query(
        `INSERT INTO product_addons (product_id, addon_id, is_required, max_select, sort_order)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (product_id, addon_id) DO UPDATE
           SET is_required = EXCLUDED.is_required, max_select = EXCLUDED.max_select, sort_order = EXCLUDED.sort_order`,
        [id, a.addon_id, a.is_required, a.max_select, a.sort_order]
      );
    }

    return id;
  });

  const created = (await getAdminProductById(productId))!;
  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: 'product.create',
    entityType: 'products',
    entityId: productId,
    afterData: created,
  });
  return created;
}

export async function updateProduct(
  id: string,
  data: {
    category_id: string;
    item_code?: string | null;
    name_ar: string;
    name_en?: string | null;
    slug?: string;
    description?: string | null;
    base_price?: number | null;
    pricing_mode?: 'fixed' | 'by_gram' | 'cashier_priced';
    currency: string;
    image_urls: ProductImage[];
    availability_status: 'available' | 'unavailable';
    publication_status: 'draft' | 'published' | 'unavailable' | 'archived';
    promo_badge?: string | null;
    min_quantity: number;
    max_quantity: number;
    is_featured: boolean;
    sort_order: number;
    needs_review?: boolean;
    review_reason?: string | null;
    variants: Array<{ id?: string; name: string; price: number; is_available: boolean; sort_order: number }>;
    addons: Array<{ addon_id: string; is_required: boolean; max_select: number; sort_order: number }>;
  },
  actor: { id: string; email: string }
): Promise<ProductRecord> {
  const before = await getAdminProductById(id);
  if (!before) throw new Error('المنتج غير موجود.');

  validatePublishableProduct(data);
  if (data.max_quantity < data.min_quantity) {
    throw new Error('الحد الأقصى للكمية يجب أن يكون أكبر من أو يساوي الحد الأدنى.');
  }

  const finalSlug = data.slug ? slugify(data.slug) : before.slug;
  const nextItemCode =
    data.item_code !== undefined ? data.item_code?.trim() || null : before.item_code;
  const nextNeedsReview =
    data.publication_status === 'published'
      ? false
      : data.needs_review !== undefined
      ? data.needs_review
      : Boolean(before.needs_review);

  await withTransaction(async (client) => {
    await client.query(
      `UPDATE products
       SET category_id = $1, item_code = $2, name_ar = $3, name_en = $4, slug = $5, description = $6,
           base_price = $7, pricing_mode = $8, currency = $9, image_urls = $10::jsonb,
           availability_status = $11, publication_status = $12, promo_badge = $13,
           min_quantity = $14, max_quantity = $15, is_featured = $16, sort_order = $17,
           needs_review = $18, review_reason = $19
       WHERE id = $20`,
      [
        data.category_id,
        nextItemCode,
        data.name_ar,
        data.name_en ?? null,
        finalSlug,
        data.description ?? null,
        data.base_price ?? null,
        data.pricing_mode ?? before.pricing_mode ?? 'fixed',
        data.currency,
        JSON.stringify(data.image_urls ?? []),
        data.availability_status,
        data.publication_status,
        data.promo_badge ?? null,
        data.min_quantity,
        data.max_quantity,
        data.is_featured,
        data.sort_order,
        nextNeedsReview,
        nextNeedsReview ? (data.review_reason ?? before.review_reason ?? null) : null,
        id,
      ]
    );

    // Sync normalized product_images table
    await client.query(`DELETE FROM product_images WHERE product_id = $1`, [id]);
    for (let i = 0; i < (data.image_urls ?? []).length; i++) {
      const img = data.image_urls[i]!;
      await client.query(
        `INSERT INTO product_images (product_id, image_url, thumb_url, alt_text, sort_order, is_primary)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [id, img.url, img.thumbUrl ?? null, img.alt ?? '', i, i === 0]
      );
    }

    // Replace variants cleanly while keeping IDs for unchanged variants if provided
    const keepIds = data.variants.map((v) => v.id).filter((vid): vid is string => Boolean(vid));
    if (keepIds.length > 0) {
      await client.query(
        `DELETE FROM product_variants WHERE product_id = $1 AND NOT (id = ANY($2::uuid[]))`,
        [id, keepIds]
      );
    } else {
      await client.query(`DELETE FROM product_variants WHERE product_id = $1`, [id]);
    }

    for (const v of data.variants) {
      if (v.id) {
        const upd = await client.query(
          `UPDATE product_variants
           SET name = $1, price = $2, is_available = $3, sort_order = $4
           WHERE id = $5 AND product_id = $6`,
          [v.name, v.price, v.is_available, v.sort_order, v.id, id]
        );
        if (!upd.rowCount) {
          await client.query(
            `INSERT INTO product_variants (product_id, name, price, is_available, sort_order)
             VALUES ($1, $2, $3, $4, $5)`,
            [id, v.name, v.price, v.is_available, v.sort_order]
          );
        }
      } else {
        await client.query(
          `INSERT INTO product_variants (product_id, name, price, is_available, sort_order)
           VALUES ($1, $2, $3, $4, $5)`,
          [id, v.name, v.price, v.is_available, v.sort_order]
        );
      }
    }

    await client.query(`DELETE FROM product_addons WHERE product_id = $1`, [id]);
    for (const a of data.addons) {
      await client.query(
        `INSERT INTO product_addons (product_id, addon_id, is_required, max_select, sort_order)
         VALUES ($1, $2, $3, $4, $5)`,
        [id, a.addon_id, a.is_required, a.max_select, a.sort_order]
      );
    }
  });

  const updated = (await getAdminProductById(id))!;
  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: 'product.update',
    entityType: 'products',
    entityId: id,
    beforeData: before,
    afterData: updated,
  });
  return updated;
}

export async function deleteProduct(id: string, actor: { id: string; email: string }): Promise<void> {
  const before = await getAdminProductById(id);
  if (!before) throw new Error('المنتج غير موجود.');
  await query(`DELETE FROM products WHERE id = $1`, [id]);
  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: 'product.delete',
    entityType: 'products',
    entityId: id,
    beforeData: before,
  });
}
