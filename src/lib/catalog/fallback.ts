import { ALL_CATALOG_SHEETS } from '@/../data/catalog';
import { type CategoryRecord, type ProductRecord } from '@/services/catalog.service';
import { type DeliveryZone } from '@/services/delivery.service';
import { type WhatsAppContact } from '@/services/settings.service';

const STATIC_TIMESTAMP = '2026-12-26T00:00:00.000Z';

function makeDeterministicUuid(groupHex: string, index: number): string {
  const tail = String(index).padStart(12, '0');
  return `00000000-0000-4000-${groupHex}-${tail}`;
}

const FEATURED_CODES = new Set([
  '104', '106', '122', '140', '273', '727', '762', '764', '777', '793', '564', '1064',
]);

let cachedCategories: CategoryRecord[] | null = null;
let cachedProducts: ProductRecord[] | null = null;

function ensureCatalogBuilt(): { categories: CategoryRecord[]; products: ProductRecord[] } {
  if (cachedCategories && cachedProducts) {
    return { categories: cachedCategories, products: cachedProducts };
  }

  const categories: CategoryRecord[] = [];
  const products: ProductRecord[] = [];
  let prodSeq = 1;

  ALL_CATALOG_SHEETS.forEach((sheet, catIdx) => {
    const catId = makeDeterministicUuid('8001', catIdx + 1);
    const cat = sheet.category;
    categories.push({
      id: catId,
      name_ar: cat.name_ar,
      name_en: cat.name_en,
      slug: cat.slug,
      description: cat.description,
      image_url: null,
      source_image: cat.source_image,
      sort_order: cat.sort_order,
      is_published: true,
      is_archived: false,
      product_count: sheet.items.length,
      published_product_count: sheet.items.length,
      created_at: STATIC_TIMESTAMP,
      updated_at: STATIC_TIMESTAMP,
    });

    sheet.items.forEach((item, idx) => {
      const pricingMode =
        item.pricing_mode === 'by_gram'
          ? 'by_gram'
          : item.pricing_mode === 'cashier_priced' || item.price === null || item.price <= 0
          ? 'cashier_priced'
          : 'fixed';
      const basePrice = pricingMode === 'fixed' ? item.price : null;
      const safeCodeSlug = item.item_code.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const slug = `item-${safeCodeSlug}`;
      const desc =
        pricingMode === 'by_gram'
          ? `قسم ${cat.name_ar} — رقم الصنف #${item.item_code} — يُباع بالجرام ويُحتسب السعر عند الكاشير عند السداد.`
          : pricingMode === 'cashier_priced'
          ? `قسم ${cat.name_ar} — رقم الصنف #${item.item_code} — يُحتسب السعر عند الكاشير عند السداد.`
          : `قسم ${cat.name_ar} — رقم الصنف الأصلي #${item.item_code}`;

      products.push({
        id: makeDeterministicUuid('8002', prodSeq++),
        category_id: catId,
        category_name_ar: cat.name_ar,
        category_slug: cat.slug,
        item_code: item.item_code,
        source_image: cat.source_image,
        needs_review: false,
        review_reason: item.review_reason ?? null,
        raw_price_text: item.raw_price_text ?? (item.price !== null ? String(item.price) : null),
        name_ar: item.name_ar,
        name_en: null,
        slug,
        description: desc,
        base_price: basePrice,
        pricing_mode: pricingMode,
        currency: 'YER',
        image_urls: [],
        availability_status: 'available',
        publication_status: 'published',
        promo_badge: null,
        min_quantity: 1,
        max_quantity: 50,
        is_featured: FEATURED_CODES.has(item.item_code),
        sort_order: idx + 1,
        variants: [],
        addons: [],
        active_offer: null,
        order_count: 0,
        created_at: STATIC_TIMESTAMP,
        updated_at: STATIC_TIMESTAMP,
      });
    });
  });

  cachedCategories = categories;
  cachedProducts = products;
  return { categories, products };
}

export function getFallbackCategories(): CategoryRecord[] {
  return ensureCatalogBuilt().categories;
}

export function getFallbackProducts(): ProductRecord[] {
  return ensureCatalogBuilt().products;
}

export function getFallbackWhatsAppContacts(): WhatsAppContact[] {
  return [
    {
      id: makeDeterministicUuid('8003', 1),
      label: 'واتساب الطلبات 1 (الأساسي)',
      phone_e164: '+967776655876',
      is_active: true,
      is_default: true,
      sort_order: 1,
      created_at: STATIC_TIMESTAMP,
      updated_at: STATIC_TIMESTAMP,
    },
    {
      id: makeDeterministicUuid('8003', 2),
      label: 'واتساب الطلبات 2',
      phone_e164: '+967777467577',
      is_active: true,
      is_default: false,
      sort_order: 2,
      created_at: STATIC_TIMESTAMP,
      updated_at: STATIC_TIMESTAMP,
    },
  ];
}

export function getFallbackDeliveryZones(): DeliveryZone[] {
  return [
    {
      id: makeDeterministicUuid('8004', 1),
      name: 'الأصبحي – شارع المقالح وما جاورها',
      fee: 500,
      minimum_order: 0,
      estimated_minutes: 30,
      is_active: true,
      sort_order: 1,
      created_at: STATIC_TIMESTAMP,
      updated_at: STATIC_TIMESTAMP,
    },
    {
      id: makeDeterministicUuid('8004', 2),
      name: 'حدة / شارع الخمسين',
      fee: 700,
      minimum_order: 0,
      estimated_minutes: 40,
      is_active: true,
      sort_order: 2,
      created_at: STATIC_TIMESTAMP,
      updated_at: STATIC_TIMESTAMP,
    },
    {
      id: makeDeterministicUuid('8004', 3),
      name: 'وسط صنعاء / الزبيري / التحرير',
      fee: 800,
      minimum_order: 0,
      estimated_minutes: 45,
      is_active: true,
      sort_order: 3,
      created_at: STATIC_TIMESTAMP,
      updated_at: STATIC_TIMESTAMP,
    },
  ];
}
