import fs from 'fs';
import path from 'path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closePool, query } from '@/lib/db/pool';
import {
  createAddon,
  createCategory,
  createProduct,
  deleteCategory,
  listCategories,
  listPublicProducts,
  updateProduct,
} from '@/services/catalog.service';
import { createDeliveryZone, listDeliveryZones } from '@/services/delivery.service';
import {
  convertOrderToSalesInvoice,
  createOrder,
  getPublicOrderConfirmation,
  updateOrderStatus,
  validateCartOnServer,
} from '@/services/orders.service';
import { listWhatsAppContacts, updateWhatsAppContact } from '@/services/settings.service';
import { createAdminUser } from '@/services/auth.service';

// Load .env.local if present so DATABASE_URL is available
const envLocalPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envLocalPath)) {
  for (const rawLine of fs.readFileSync(envLocalPath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq > 0) {
      const k = line.slice(0, eq).trim();
      const v = line.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
      if (!(k in process.env)) process.env[k] = v;
    }
  }
}

const hasDb = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDb)('PostgreSQL Integration: Catalog, Orders, Idempotency & WhatsApp', () => {
  let actor = { id: '', email: 'int-owner@alamerjuices.local', fullName: 'مالك الاختبار' };
  let testCatId = '';
  let testProductId = '';
  let testVariantLargeId = '';
  let testAddonId = '';
  let inactiveZoneId = '';
  let activeZoneId = '';
  let createdOrderId = '';
  let createdOrderPublicId = '';

  beforeAll(async () => {
    // Ensure a test admin actor exists
    const existing = await query<{ id: string; email: string; full_name: string }>(
      `SELECT id, email, full_name FROM admin_users WHERE role = 'OWNER' LIMIT 1`
    );
    if (existing.rows[0]) {
      actor = {
        id: existing.rows[0].id,
        email: existing.rows[0].email,
        fullName: existing.rows[0].full_name,
      };
    } else {
      const created = await createAdminUser(
        {
          full_name: 'مالك الاختبار',
          email: `int-owner-${Date.now()}@alamerjuices.local`,
          password: 'Alamer#Integration!2026Strong',
          role: 'OWNER',
          is_active: true,
        },
        { id: '00000000-0000-0000-0000-000000000000', email: 'system' }
      ).catch(async () => {
        const res = await query<{ id: string; email: string; full_name: string }>(
          `SELECT id, email, full_name FROM admin_users LIMIT 1`
        );
        return res.rows[0]!;
      });
      actor = { id: created.id, email: created.email, fullName: created.full_name };
    }
  });

  afterAll(async () => {
    // Clean up test records so DB stays pristine
    if (createdOrderId) {
      await query(`DELETE FROM payments WHERE order_id = $1`, [createdOrderId]);
      await query(`DELETE FROM orders WHERE id = $1`, [createdOrderId]);
    }
    if (testProductId) {
      await query(`DELETE FROM products WHERE id = $1`, [testProductId]);
    }
    if (testAddonId) {
      await query(`DELETE FROM addons WHERE id = $1`, [testAddonId]);
    }
    if (testCatId) {
      await query(`DELETE FROM categories WHERE id = $1`, [testCatId]);
    }
    if (inactiveZoneId) {
      await query(`DELETE FROM delivery_zones WHERE id = $1`, [inactiveZoneId]);
    }
    if (activeZoneId) {
      await query(`DELETE FROM delivery_zones WHERE id = $1`, [activeZoneId]);
    }
    await closePool();
  });

  it('has both seeded official WhatsApp numbers active with +967776655876 as default', async () => {
    const contacts = await listWhatsAppContacts(true);
    const phones = contacts.map((c) => c.phone_e164);
    expect(phones).toContain('+967776655876');
    expect(phones).toContain('+967777467577');
    const def = contacts.find((c) => c.is_default);
    expect(def?.phone_e164).toBe('+967776655876');
  });

  it('keeps all seeded Section 7 draft products hidden from public storefront', async () => {
    const publicProducts = await listPublicProducts();
    const slugs = publicProducts.map((p) => p.slug);
    expect(slugs).not.toContain('peach-with-orange');
    expect(slugs).not.toContain('season-box');
    expect(slugs).not.toContain('laylat-khamis-juice');
  });

  it('has all 10 imported POS categories, zero duplicate item_codes, and all 763 items published including 36 by-gram items', async () => {
    const publicCats = await listCategories({ publicOnly: true });
    expect(publicCats.length).toBe(10);

    const dupRes = await query<{ item_code: string; cnt: string }>(
      `SELECT item_code, COUNT(*)::text AS cnt
       FROM products
       WHERE item_code IS NOT NULL
       GROUP BY item_code
       HAVING COUNT(*) > 1`
    );
    expect(dupRes.rows.length).toBe(0);

    const countsRes = await query<{
      total_pos: string;
      published_pos: string;
      by_gram_pos: string;
      cashier_priced_pos: string;
    }>(
      `SELECT
         COUNT(*) FILTER (WHERE item_code IS NOT NULL)::text AS total_pos,
         COUNT(*) FILTER (WHERE item_code IS NOT NULL AND publication_status = 'published')::text AS published_pos,
         COUNT(*) FILTER (WHERE item_code IS NOT NULL AND pricing_mode = 'by_gram')::text AS by_gram_pos,
         COUNT(*) FILTER (WHERE item_code IS NOT NULL AND pricing_mode = 'cashier_priced')::text AS cashier_priced_pos
       FROM products`
    );
    expect(Number(countsRes.rows[0]?.total_pos)).toBe(763);
    expect(Number(countsRes.rows[0]?.published_pos)).toBe(763);
    expect(Number(countsRes.rows[0]?.by_gram_pos)).toBe(36);
    expect(Number(countsRes.rows[0]?.cashier_priced_pos)).toBe(5);

    const publicProducts = await listPublicProducts();
    // Spot check verified POS SKU #104 (مانجو طبيعي, 500)
    const mango104 = publicProducts.find((p) => p.item_code === '104');
    expect(mango104?.name_ar).toBe('مانجو طبيعي');
    expect(mango104?.base_price).toBe(500);
    // Spot check fruits-by-kilo by-gram item #901 (كيلو مانجو طبيعي)
    const mangoKilo901 = publicProducts.find((p) => p.item_code === '901');
    expect(mangoKilo901?.pricing_mode).toBe('by_gram');
    expect(mangoKilo901?.base_price).toBeNull();
    // Spot check fruits-by-kilo category has all 37 items published
    const kiloProducts = publicProducts.filter((p) => p.category_slug === 'fruits-by-kilo');
    expect(kiloProducts.length).toBe(37);
  });

  it('rejects publishing a product without a valid price (FR-003)', async () => {
    const cats = await listCategories();
    const catId = cats[0]!.id;
    await expect(
      createProduct(
        {
          category_id: catId,
          name_ar: 'منتج بلا سعر',
          slug: `no-price-${Date.now()}`,
          base_price: null,
          currency: 'YER',
          image_urls: [],
          availability_status: 'available',
          publication_status: 'published',
          min_quantity: 1,
          max_quantity: 10,
          is_featured: false,
          sort_order: 99,
          variants: [],
          addons: [],
        },
        actor
      )
    ).rejects.toThrow(/لا يمكن نشر منتج بدون سعر/);
  });

  it('executes full catalog -> cart validation -> tamper-proof idempotent order -> snapshot -> WhatsApp flow', async () => {
    const suffix = Date.now();

    // 1. Create category, addon, product (draft first -> hidden -> then published)
    const cat = await createCategory(
      {
        name_ar: `قسم اختبار ${suffix}`,
        name_en: `Test Cat ${suffix}`,
        slug: `test-cat-${suffix}`,
        sort_order: 99,
        is_published: true,
        is_archived: false,
      },
      actor
    );
    testCatId = cat.id;

    const addon = await createAddon(
      { name_ar: `عسل اختبار ${suffix}`, price: 300, is_active: true },
      actor
    );
    testAddonId = addon.id;

    const draftProd = await createProduct(
      {
        category_id: cat.id,
        item_code: `T-${String(suffix).slice(-6)}`,
        name_ar: `عصير الأمير التجريبي ${suffix}`,
        slug: `alamer-test-juice-${suffix}`,
        description: 'وصف اختباري',
        base_price: 1000,
        currency: 'YER',
        image_urls: [],
        availability_status: 'available',
        publication_status: 'draft',
        min_quantity: 1,
        max_quantity: 20,
        is_featured: false,
        sort_order: 1,
        variants: [
          { name: 'وسط', price: 1200, is_available: true, sort_order: 1 },
          { name: 'كبير', price: 1600, is_available: true, sort_order: 2 },
        ],
        addons: [{ addon_id: addon.id, is_required: false, max_select: 2, sort_order: 1 }],
      },
      actor
    );
    testProductId = draftProd.id;
    testVariantLargeId = draftProd.variants.find((v) => v.name === 'كبير')!.id;

    // Draft must not appear publicly
    const publicBefore = await listPublicProducts({ categoryId: cat.id });
    expect(publicBefore.some((p) => p.id === draftProd.id)).toBe(false);

    // Publish product
    await updateProduct(
      draftProd.id,
      {
        category_id: cat.id,
        name_ar: draftProd.name_ar,
        slug: draftProd.slug,
        description: draftProd.description,
        base_price: 1000,
        currency: 'YER',
        image_urls: [],
        availability_status: 'available',
        publication_status: 'published',
        min_quantity: 1,
        max_quantity: 20,
        is_featured: false,
        sort_order: 1,
        variants: draftProd.variants.map((v) => ({
          id: v.id,
          name: v.name,
          price: v.price,
          is_available: v.is_available,
          sort_order: v.sort_order,
        })),
        addons: [{ addon_id: addon.id, is_required: false, max_select: 2, sort_order: 1 }],
      },
      actor
    );

    // FR-002: Deleting category with published product must be blocked
    await expect(deleteCategory(cat.id, actor)).rejects.toThrow(/لا يمكن حذف قسم مرتبط بمنتجات منشورة/);

    // 2. Create active & inactive delivery zones
    const inactiveZone = await createDeliveryZone(
      {
        name: `منطقة متوقفة ${suffix}`,
        fee: 800,
        minimum_order: 0,
        estimated_minutes: 40,
        is_active: false,
        sort_order: 98,
      },
      actor
    );
    inactiveZoneId = inactiveZone.id;

    const activeZone = await createDeliveryZone(
      {
        name: `منطقة نشطة ${suffix}`,
        fee: 500,
        minimum_order: 1000,
        estimated_minutes: 30,
        is_active: true,
        sort_order: 97,
      },
      actor
    );
    activeZoneId = activeZone.id;
    expect((await listDeliveryZones(true)).some((z) => z.id === inactiveZone.id)).toBe(false);

    // 3. Server detects tampered client_unit_price and enforces DB price (1600, not 1)
    const validation = await validateCartOnServer({
      fulfillment_method: 'delivery',
      delivery_zone_id: activeZone.id,
      items: [
        {
          product_id: draftProd.id,
          variant_id: testVariantLargeId,
          quantity: 2,
          addons: [{ addon_id: addon.id, quantity: 1 }],
          client_unit_price: 1, // tampered!
        },
      ],
    });
    expect(validation.requiresPriceConfirmation).toBe(true);
    // (1600 + 300) * 2 = 3800 + 500 delivery = 4300
    expect(validation.pricing?.subtotal).toBe(3800);
    expect(validation.pricing?.deliveryFee).toBe(500);
    expect(validation.pricing?.grandTotal).toBe(4300);

    // 4. Rejects inactive delivery zone & missing address (AC #9)
    await expect(
      createOrder({
        idempotency_key: `fail-zone-${suffix}`,
        customer_name: 'عميل تجريبي',
        customer_phone: '771112233',
        fulfillment_method: 'delivery',
        delivery_zone_id: inactiveZone.id,
        address: 'شارع المقالح',
        payment_method_id: 'cash_on_delivery',
        items: [{ product_id: draftProd.id, variant_id: testVariantLargeId, quantity: 1, addons: [] }],
      })
    ).rejects.toThrow(/غير مدعومة أو متوقفة/);

    await expect(
      createOrder({
        idempotency_key: `fail-addr-${suffix}`,
        customer_name: 'عميل تجريبي',
        customer_phone: '771112233',
        fulfillment_method: 'delivery',
        delivery_zone_id: activeZone.id,
        address: '',
        payment_method_id: 'cash_on_delivery',
        items: [{ product_id: draftProd.id, variant_id: testVariantLargeId, quantity: 1, addons: [] }],
      })
    ).rejects.toThrow(/العنوان التفصيلي/);

    // 5. Idempotent transactional order creation (AC #10)
    const idemKey = `idem-order-${suffix}`;
    const first = await createOrder({
      idempotency_key: idemKey,
      customer_name: 'عميل الأمير',
      customer_phone: '771234567',
      fulfillment_method: 'delivery',
      delivery_zone_id: activeZone.id,
      address: 'الأصبحي – بجوار الشلال مول',
      customer_notes: 'بارد جداً',
      payment_method_id: 'cash_on_delivery',
      items: [
        {
          product_id: draftProd.id,
          variant_id: testVariantLargeId,
          quantity: 2,
          addons: [{ addon_id: addon.id, quantity: 1 }],
        },
      ],
    });
    createdOrderId = first.order.id;
    createdOrderPublicId = first.order.public_id;

    expect(first.deduplicated).toBe(false);
    expect(first.order.grand_total).toBe(4300);
    expect(first.order.status).toBe('awaiting_whatsapp');
    expect(first.order.public_order_number).toMatch(/^AJ-\d{8}-\d{4}$/);

    // Second call with identical idempotency key returns SAME order without creating duplicate
    const second = await createOrder({
      idempotency_key: idemKey,
      customer_name: 'عميل الأمير',
      customer_phone: '771234567',
      fulfillment_method: 'delivery',
      delivery_zone_id: activeZone.id,
      address: 'الأصبحي – بجوار الشلال مول',
      payment_method_id: 'cash_on_delivery',
      items: [
        {
          product_id: draftProd.id,
          variant_id: testVariantLargeId,
          quantity: 2,
          addons: [{ addon_id: addon.id, quantity: 1 }],
        },
      ],
    });
    expect(second.deduplicated).toBe(true);
    expect(second.order.id).toBe(first.order.id);
    expect(second.order.public_order_number).toBe(first.order.public_order_number);

    // 6. Immutable catalog snapshots (AC #11): update product price & name, verify old order unchanged!
    await updateProduct(
      draftProd.id,
      {
        category_id: cat.id,
        name_ar: 'اسم جديد بعد الطلب',
        slug: draftProd.slug,
        base_price: 9999,
        currency: 'YER',
        image_urls: [],
        availability_status: 'available',
        publication_status: 'published',
        min_quantity: 1,
        max_quantity: 20,
        is_featured: false,
        sort_order: 1,
        variants: [{ id: testVariantLargeId, name: 'كبير', price: 9999, is_available: true, sort_order: 1 }],
        addons: [],
      },
      actor
    );

    const confirmation = await getPublicOrderConfirmation(createdOrderPublicId);
    expect(confirmation).not.toBeNull();
    expect(confirmation!.order.items[0]!.product_name_snapshot).toBe(draftProd.name_ar);
    expect(confirmation!.order.items[0]!.unit_price_snapshot).toBe(1600);
    expect(confirmation!.whatsappTargets.length).toBeGreaterThanOrEqual(2);

    // 7. Dynamic WhatsApp disable test (AC #15)
    const wa2 = confirmation!.whatsappTargets.find((t) => t.phone_e164 === '+967777467577')!;
    await updateWhatsAppContact(wa2.id, { is_active: false }, actor);
    try {
      const afterDisable = await getPublicOrderConfirmation(createdOrderPublicId);
      expect(afterDisable!.whatsappTargets.some((t) => t.phone_e164 === '+967777467577')).toBe(false);
      expect(afterDisable!.whatsappTargets.some((t) => t.phone_e164 === '+967776655876')).toBe(true);
    } finally {
      await updateWhatsAppContact(wa2.id, { is_active: true }, actor);
    }

    // 8. Order status update & audit trail (AC #18)
    const updatedOrder = await updateOrderStatus({
      orderId: createdOrderId,
      newStatus: 'confirmed',
      note: 'تم التأكيد عبر واتساب 1',
      actor,
    });
    expect(updatedOrder.status).toBe('confirmed');
    expect(updatedOrder.status_history?.some((h) => h.new_status === 'confirmed' && h.changed_by === actor.id)).toBe(true);
    expect(updatedOrder.payment_status).toBe('unpaid');
    expect(updatedOrder.items[0]?.item_code_snapshot).toBe(`T-${String(suffix).slice(-6)}`);

    // 9. Cashier conversion to official sales invoice & payment collection
    const invoiced = await convertOrderToSalesInvoice({
      orderId: createdOrderId,
      paymentMethod: 'نقداً عند الكاشير',
      notes: 'تم التحصيل في اختبار التكامل',
      actor,
    });
    expect(invoiced.alreadyInvoiced).toBe(false);
    expect(invoiced.order.payment_status).toBe('paid');
    expect(invoiced.order.invoice_number).toMatch(/^INV-\d{8}-\d{4}$/);
    expect(invoiced.order.payments?.length).toBe(1);
    expect(invoiced.order.payments?.[0]?.amount).toBe(4300);

    // Calling invoice conversion a second time is idempotent
    const secondInvoice = await convertOrderToSalesInvoice({
      orderId: createdOrderId,
      paymentMethod: 'نقداً عند الكاشير',
      actor,
    });
    expect(secondInvoice.alreadyInvoiced).toBe(true);
    expect(secondInvoice.order.invoice_number).toBe(invoiced.order.invoice_number);
  });
});
