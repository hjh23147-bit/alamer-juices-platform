import crypto from 'crypto';
import { isDatabaseUnavailableError, query, withTransaction } from '@/lib/db/pool';
import { getFallbackProducts } from '@/lib/catalog/fallback';
import {
  calculateOrderPricing,
  type PricedLineInput,
  type OrderPricingOutput,
  toMinorUnits,
} from '@/lib/pricing/engine';
import {
  buildWhatsAppClickToChatUrl,
  buildWhatsAppOrderMessage,
  buildWhatsAppWebFallbackUrl,
} from '@/lib/whatsapp/formatter';
import { escapeCsvCell, formatDateTimeAden, getAdenDateKey, type OrderStatus } from '@/lib/utils/arabic';
import { getActiveOfferRules } from './catalog.service';
import { getDeliveryZoneById } from './delivery.service';
import { getStoreSettings, listWhatsAppContacts, type WhatsAppContact } from './settings.service';
import { recordAuditLog } from './audit.service';

export interface CartItemRequest {
  product_id: string;
  variant_id?: string | null;
  quantity: number;
  weight_grams?: number | null;
  addons: Array<{ addon_id: string; quantity: number }>;
  notes?: string | null;
  client_unit_price?: number;
}

export interface ValidatedCartItemIssue {
  index: number;
  product_id: string;
  product_name: string;
  type: 'unavailable' | 'price_changed' | 'quantity_out_of_range' | 'addon_unavailable';
  message: string;
  old_price?: number;
  new_price?: number;
}

export interface CartValidationResult {
  valid: boolean;
  requiresPriceConfirmation: boolean;
  hasUnavailableItems: boolean;
  issues: ValidatedCartItemIssue[];
  pricing: OrderPricingOutput | null;
  currency: { code: string; symbol: string; decimals: number };
  deliveryZone: {
    id: string;
    name: string;
    fee: number;
    minimum_order: number;
    estimated_minutes: number;
  } | null;
  minimumOrderError: string | null;
}

export async function validateCartOnServer(params: {
  items: CartItemRequest[];
  fulfillment_method: 'delivery' | 'pickup';
  delivery_zone_id?: string | null;
}): Promise<CartValidationResult> {
  const [settings, activeOffers] = await Promise.all([
    getStoreSettings(),
    getActiveOfferRules(),
  ]);

  const productIds = Array.from(new Set(params.items.map((i) => i.product_id)));
  const variantIds = Array.from(
    new Set(params.items.map((i) => i.variant_id).filter((id): id is string => Boolean(id)))
  );
  const addonIds = Array.from(
    new Set(params.items.flatMap((i) => i.addons.map((a) => a.addon_id)))
  );

  let productsRes: { rows: Record<string, unknown>[] };
  let variantsRes: { rows: Record<string, unknown>[] };
  let addonsRes: { rows: Record<string, unknown>[] };
  let productAddonsRes: { rows: Record<string, unknown>[] };
  let allProductVariantsRes: { rows: Array<{ product_id: string; count: string }> };

  try {
    [productsRes, variantsRes, addonsRes, productAddonsRes] = await Promise.all([
      query(
        `SELECT p.*, c.is_published AS cat_published, c.is_archived AS cat_archived
         FROM products p
         JOIN categories c ON c.id = p.category_id
         WHERE p.id = ANY($1::uuid[])`,
        [productIds]
      ),
      variantIds.length > 0
        ? query(`SELECT * FROM product_variants WHERE id = ANY($1::uuid[])`, [variantIds])
        : Promise.resolve({ rows: [] as Record<string, unknown>[] }),
      addonIds.length > 0
        ? query(`SELECT * FROM addons WHERE id = ANY($1::uuid[])`, [addonIds])
        : Promise.resolve({ rows: [] as Record<string, unknown>[] }),
      productIds.length > 0
        ? query(
            `SELECT product_id, addon_id, max_select FROM product_addons WHERE product_id = ANY($1::uuid[])`,
            [productIds]
          )
        : Promise.resolve({ rows: [] as Record<string, unknown>[] }),
    ]);

    // Also check which products have variants defined
    allProductVariantsRes = await query<{ product_id: string; count: string }>(
      `SELECT product_id, COUNT(*)::text AS count
       FROM product_variants
       WHERE product_id = ANY($1::uuid[]) AND is_available = TRUE
       GROUP BY product_id`,
      [productIds]
    );
  } catch (err) {
    if (!isDatabaseUnavailableError(err)) throw err;
    const fallbackMap = new Map(getFallbackProducts().map((p) => [p.id, p]));
    productsRes = {
      rows: productIds
        .map((id) => fallbackMap.get(id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
        .map((p) => ({
          ...p,
          cat_published: true,
          cat_archived: false,
        })),
    };
    variantsRes = { rows: [] };
    addonsRes = { rows: [] };
    productAddonsRes = { rows: [] };
    allProductVariantsRes = { rows: [] };
  }
  const productHasVariants = new Map<string, boolean>();
  for (const r of allProductVariantsRes.rows) {
    productHasVariants.set(r.product_id, Number(r.count) > 0);
  }

  const productsMap = new Map<string, Record<string, unknown>>();
  for (const r of productsRes.rows) productsMap.set(String(r.id), r);

  const variantsMap = new Map<string, Record<string, unknown>>();
  for (const r of variantsRes.rows) variantsMap.set(String(r.id), r);

  const addonsMap = new Map<string, Record<string, unknown>>();
  for (const r of addonsRes.rows) addonsMap.set(String(r.id), r);

  const allowedProductAddons = new Map<string, Map<string, number>>();
  for (const r of productAddonsRes.rows) {
    const pid = String(r.product_id);
    const map = allowedProductAddons.get(pid) ?? new Map<string, number>();
    map.set(String(r.addon_id), Number(r.max_select ?? 1));
    allowedProductAddons.set(pid, map);
  }

  const issues: ValidatedCartItemIssue[] = [];
  const pricedInputs: PricedLineInput[] = [];
  let hasUnavailableItems = false;
  let requiresPriceConfirmation = false;

  for (let idx = 0; idx < params.items.length; idx++) {
    const item = params.items[idx]!;
    const prod = productsMap.get(item.product_id);

    if (
      !prod ||
      prod.publication_status !== 'published' ||
      prod.availability_status !== 'available' ||
      !prod.cat_published ||
      prod.cat_archived
    ) {
      hasUnavailableItems = true;
      issues.push({
        index: idx,
        product_id: item.product_id,
        product_name: prod ? String(prod.name_ar) : 'منتج غير متوفر',
        type: 'unavailable',
        message: `المنتج "${prod ? String(prod.name_ar) : 'المحدد'}" لم يعد متوفراً حالياً. يرجى إزالته من السلة.`,
      });
      continue;
    }

    const minQty = Number(prod.min_quantity ?? 1);
    const maxQty = Number(prod.max_quantity ?? 50);
    if (item.quantity < minQty || item.quantity > maxQty) {
      hasUnavailableItems = true;
      issues.push({
        index: idx,
        product_id: item.product_id,
        product_name: String(prod.name_ar),
        type: 'quantity_out_of_range',
        message: `الكمية المسموحة للمنتج "${String(prod.name_ar)}" هي بين ${minQty} و ${maxQty}.`,
      });
      continue;
    }

    const pricingMode =
      (prod.pricing_mode as 'fixed' | 'by_gram' | 'cashier_priced') ?? 'fixed';
    let unitPrice: number | null = null;
    let variantName: string | null = null;
    let resolvedWeightGrams: number | null = null;

    if (pricingMode === 'by_gram') {
      const g = item.weight_grams ?? 500;
      if (!Number.isInteger(g) || g < 50 || g > 50000) {
        hasUnavailableItems = true;
        issues.push({
          index: idx,
          product_id: item.product_id,
          product_name: String(prod.name_ar),
          type: 'quantity_out_of_range',
          message: `يرجى تحديد الوزن بالجرام للمنتج "${String(prod.name_ar)}" (بين 50 جرام و 50,000 جرام).`,
        });
        continue;
      }
      resolvedWeightGrams = g;
      unitPrice = 0; // Priced by Cashier upon settlement
    } else if (pricingMode === 'cashier_priced') {
      unitPrice = 0; // Priced by Cashier upon settlement
    } else if (item.variant_id) {
      const variant = variantsMap.get(item.variant_id);
      if (!variant || String(variant.product_id) !== item.product_id || !variant.is_available) {
        hasUnavailableItems = true;
        issues.push({
          index: idx,
          product_id: item.product_id,
          product_name: String(prod.name_ar),
          type: 'unavailable',
          message: `الحجم المختار للمنتج "${String(prod.name_ar)}" غير متوفر حالياً.`,
        });
        continue;
      }
      unitPrice = Number(variant.price);
      variantName = String(variant.name);
    } else {
      if (prod.base_price === null || prod.base_price === undefined) {
        hasUnavailableItems = true;
        issues.push({
          index: idx,
          product_id: item.product_id,
          product_name: String(prod.name_ar),
          type: 'unavailable',
          message: productHasVariants.get(item.product_id)
            ? `يرجى اختيار الحجم المطلوب للمنتج "${String(prod.name_ar)}".`
            : `المنتج "${String(prod.name_ar)}" لا يحتوي على سعر معتمد حالياً.`,
        });
        continue;
      }
      unitPrice = Number(prod.base_price);
    }

    if (
      pricingMode === 'fixed' &&
      item.client_unit_price !== undefined &&
      toMinorUnits(item.client_unit_price) !== toMinorUnits(unitPrice)
    ) {
      requiresPriceConfirmation = true;
      issues.push({
        index: idx,
        product_id: item.product_id,
        product_name: String(prod.name_ar),
        type: 'price_changed',
        message: `تغير سعر "${String(prod.name_ar)}" من ${item.client_unit_price} إلى ${unitPrice} ${settings.currency_config.code}. يرجى تأكيد الموافقة على السعر الجديد.`,
        old_price: item.client_unit_price,
        new_price: unitPrice,
      });
    }

    const validAddons: PricedLineInput['addons'] = [];
    const prodAddonLinks = allowedProductAddons.get(item.product_id);
    let addonFailed = false;
    for (const reqAddon of item.addons) {
      const addonRow = addonsMap.get(reqAddon.addon_id);
      const maxAllowed = prodAddonLinks?.get(reqAddon.addon_id);
      if (!addonRow || !addonRow.is_active || !maxAllowed || reqAddon.quantity > maxAllowed) {
        addonFailed = true;
        hasUnavailableItems = true;
        issues.push({
          index: idx,
          product_id: item.product_id,
          product_name: String(prod.name_ar),
          type: 'addon_unavailable',
          message: `إحدى الإضافات المختارة للمنتج "${String(prod.name_ar)}" غير متوفرة حالياً.`,
        });
        break;
      }
      validAddons.push({
        id: String(addonRow.id),
        nameAr: String(addonRow.name_ar),
        price: Number(addonRow.price),
        quantity: reqAddon.quantity,
      });
    }
    if (addonFailed) continue;

    pricedInputs.push({
      productId: item.product_id,
      categoryId: String(prod.category_id),
      productNameAr: String(prod.name_ar),
      variantId: item.variant_id ?? null,
      variantName,
      pricingMode,
      weightGrams: resolvedWeightGrams,
      unitPrice,
      quantity: item.quantity,
      addons: validAddons,
      notes: item.notes ?? null,
    });
  }

  let deliveryZone: CartValidationResult['deliveryZone'] = null;
  let deliveryZoneFee = 0;

  if (params.fulfillment_method === 'delivery' && params.delivery_zone_id) {
    const z = await getDeliveryZoneById(params.delivery_zone_id);
    if (z && z.is_active) {
      deliveryZone = {
        id: z.id,
        name: z.name,
        fee: z.fee,
        minimum_order: z.minimum_order,
        estimated_minutes: z.estimated_minutes,
      };
      deliveryZoneFee = z.fee;
    }
  }

  let pricing: OrderPricingOutput | null = null;
  let minimumOrderError: string | null = null;

  if (pricedInputs.length > 0 && !hasUnavailableItems) {
    pricing = calculateOrderPricing({
      items: pricedInputs,
      activeOffers,
      fulfillmentMethod: params.fulfillment_method,
      deliveryZoneFee,
      freeDeliveryEnabled: settings.order_and_delivery.free_delivery_enabled,
      freeDeliveryThreshold: settings.order_and_delivery.free_delivery_threshold,
    });

    const netBeforeDelivery = Math.max(0, pricing.subtotal - pricing.discountTotal);
    const storeMin = settings.order_and_delivery.minimum_order ?? 0;
    const zoneMin = deliveryZone?.minimum_order ?? 0;
    const requiredMin = Math.max(storeMin, zoneMin);
    if (requiredMin > 0 && !pricing.hasCashierPricedItems && netBeforeDelivery < requiredMin) {
      minimumOrderError = `الحد الأدنى للطلب هو ${requiredMin} ${settings.currency_config.code}.`;
    }
  }

  return {
    valid: !hasUnavailableItems && !minimumOrderError && pricedInputs.length > 0,
    requiresPriceConfirmation,
    hasUnavailableItems,
    issues,
    pricing,
    currency: settings.currency_config,
    deliveryZone,
    minimumOrderError,
  };
}

export interface OrderItemDetail {
  id: string;
  product_id: string | null;
  item_code_snapshot: string | null;
  product_name_snapshot: string;
  variant_name_snapshot: string | null;
  pricing_mode_snapshot: 'fixed' | 'by_gram' | 'cashier_priced';
  weight_grams: number | null;
  unit_price_snapshot: number;
  discount_amount_snapshot: number;
  offer_title_snapshot: string | null;
  quantity: number;
  line_total: number;
  notes: string | null;
  addons: Array<{
    id: string;
    addon_name_snapshot: string;
    addon_price_snapshot: number;
    quantity: number;
  }>;
}

export interface OrderPaymentRecord {
  id: string;
  invoice_number: string;
  amount: number;
  currency: string;
  payment_method: string;
  status: string;
  collected_by_name: string | null;
  collected_at: string;
  notes: string | null;
}

export interface OrderDetailRecord {
  id: string;
  public_id: string;
  public_order_number: string;
  invoice_number: string | null;
  invoiced_at: string | null;
  payment_status: 'unpaid' | 'paid' | 'refunded';
  customer_name_snapshot: string;
  customer_phone_snapshot: string;
  fulfillment_method: 'delivery' | 'pickup';
  delivery_zone_id: string | null;
  delivery_zone_name_snapshot: string | null;
  address_snapshot: string | null;
  customer_notes: string | null;
  internal_notes?: string | null;
  subtotal: number;
  discount_total: number;
  delivery_fee: number;
  grand_total: number;
  currency: string;
  payment_method_label: string;
  status: OrderStatus;
  selected_whatsapp_contact_id: string | null;
  whatsapp_opened_at: string | null;
  created_at: string;
  updated_at: string;
  items: OrderItemDetail[];
  payments?: OrderPaymentRecord[];
  status_history?: Array<{
    id: string;
    old_status: string | null;
    new_status: string;
    changed_by: string | null;
    changed_by_name: string | null;
    note: string | null;
    created_at: string;
  }>;
}

async function hydrateOrder(
  orderRow: Record<string, unknown>,
  includeInternal: boolean
): Promise<OrderDetailRecord> {
  const orderId = String(orderRow.id);
  const itemsRes = await query(
    `SELECT * FROM order_items WHERE order_id = $1 ORDER BY id ASC`,
    [orderId]
  );
  const itemIds = itemsRes.rows.map((i) => String(i.id));
  const addonsRes =
    itemIds.length > 0
      ? await query(
          `SELECT * FROM order_item_addons WHERE order_item_id = ANY($1::uuid[]) ORDER BY id ASC`,
          [itemIds]
        )
      : { rows: [] as Record<string, unknown>[] };

  const addonsByItem = new Map<string, OrderItemDetail['addons']>();
  for (const a of addonsRes.rows) {
    const iid = String(a.order_item_id);
    const arr = addonsByItem.get(iid) ?? [];
    arr.push({
      id: String(a.id),
      addon_name_snapshot: String(a.addon_name_snapshot),
      addon_price_snapshot: Number(a.addon_price_snapshot),
      quantity: Number(a.quantity),
    });
    addonsByItem.set(iid, arr);
  }

  const items: OrderItemDetail[] = itemsRes.rows.map((i) => ({
    id: String(i.id),
    product_id: i.product_id ? String(i.product_id) : null,
    item_code_snapshot: i.item_code_snapshot ? String(i.item_code_snapshot) : null,
    product_name_snapshot: String(i.product_name_snapshot),
    variant_name_snapshot: i.variant_name_snapshot ? String(i.variant_name_snapshot) : null,
    pricing_mode_snapshot:
      (i.pricing_mode_snapshot as 'fixed' | 'by_gram' | 'cashier_priced') ?? 'fixed',
    weight_grams: i.weight_grams !== null && i.weight_grams !== undefined ? Number(i.weight_grams) : null,
    unit_price_snapshot: Number(i.unit_price_snapshot),
    discount_amount_snapshot: Number(i.discount_amount_snapshot ?? 0),
    offer_title_snapshot: i.offer_title_snapshot ? String(i.offer_title_snapshot) : null,
    quantity: Number(i.quantity),
    line_total: Number(i.line_total),
    notes: i.notes ? String(i.notes) : null,
    addons: addonsByItem.get(String(i.id)) ?? [],
  }));

  let statusHistory: OrderDetailRecord['status_history'] = undefined;
  let payments: OrderPaymentRecord[] | undefined = undefined;
  if (includeInternal) {
    const [histRes, payRes] = await Promise.all([
      query(
        `SELECT * FROM order_status_history WHERE order_id = $1 ORDER BY created_at DESC`,
        [orderId]
      ),
      query(
        `SELECT * FROM payments WHERE order_id = $1 ORDER BY collected_at DESC`,
        [orderId]
      ),
    ]);
    statusHistory = histRes.rows.map((h) => ({
      id: String(h.id),
      old_status: h.old_status ? String(h.old_status) : null,
      new_status: String(h.new_status),
      changed_by: h.changed_by ? String(h.changed_by) : null,
      changed_by_name: h.changed_by_name ? String(h.changed_by_name) : null,
      note: h.note ? String(h.note) : null,
      created_at: String(h.created_at),
    }));
    payments = payRes.rows.map((p) => ({
      id: String(p.id),
      invoice_number: String(p.invoice_number),
      amount: Number(p.amount),
      currency: String(p.currency),
      payment_method: String(p.payment_method),
      status: String(p.status),
      collected_by_name: p.collected_by_name ? String(p.collected_by_name) : null,
      collected_at: String(p.collected_at),
      notes: p.notes ? String(p.notes) : null,
    }));
  }

  return {
    id: orderId,
    public_id: String(orderRow.public_id),
    public_order_number: String(orderRow.public_order_number),
    invoice_number: orderRow.invoice_number ? String(orderRow.invoice_number) : null,
    invoiced_at: orderRow.invoiced_at ? String(orderRow.invoiced_at) : null,
    payment_status: (orderRow.payment_status as 'unpaid' | 'paid' | 'refunded') ?? 'unpaid',
    customer_name_snapshot: String(orderRow.customer_name_snapshot),
    customer_phone_snapshot: String(orderRow.customer_phone_snapshot),
    fulfillment_method: orderRow.fulfillment_method as 'delivery' | 'pickup',
    delivery_zone_id: orderRow.delivery_zone_id ? String(orderRow.delivery_zone_id) : null,
    delivery_zone_name_snapshot: orderRow.delivery_zone_name_snapshot
      ? String(orderRow.delivery_zone_name_snapshot)
      : null,
    address_snapshot: orderRow.address_snapshot ? String(orderRow.address_snapshot) : null,
    customer_notes: orderRow.customer_notes ? String(orderRow.customer_notes) : null,
    ...(includeInternal
      ? { internal_notes: orderRow.internal_notes ? String(orderRow.internal_notes) : null }
      : {}),
    subtotal: Number(orderRow.subtotal),
    discount_total: Number(orderRow.discount_total),
    delivery_fee: Number(orderRow.delivery_fee),
    grand_total: Number(orderRow.grand_total),
    currency: String(orderRow.currency),
    payment_method_label: String(orderRow.payment_method_label),
    status: orderRow.status as OrderStatus,
    selected_whatsapp_contact_id: orderRow.selected_whatsapp_contact_id
      ? String(orderRow.selected_whatsapp_contact_id)
      : null,
    whatsapp_opened_at: orderRow.whatsapp_opened_at ? String(orderRow.whatsapp_opened_at) : null,
    created_at: String(orderRow.created_at),
    updated_at: String(orderRow.updated_at),
    items,
    payments,
    status_history: statusHistory,
  };
}

export class OrderCreationError extends Error {
  status: number;
  code: string;
  details?: unknown;
  constructor(message: string, status = 400, code = 'ORDER_ERROR', details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function createOrder(input: {
  idempotency_key: string;
  customer_name: string;
  customer_phone: string;
  fulfillment_method: 'delivery' | 'pickup';
  delivery_zone_id?: string | null;
  address?: string | null;
  customer_notes?: string | null;
  payment_method_id: string;
  items: CartItemRequest[];
  accept_price_updates?: boolean;
}): Promise<{ order: OrderDetailRecord; deduplicated: boolean }> {
  // Fast idempotency check before validation
  const existingFast = await query(
    `SELECT * FROM orders WHERE idempotency_key = $1`,
    [input.idempotency_key]
  );
  if (existingFast.rows[0]) {
    return {
      order: await hydrateOrder(existingFast.rows[0], false),
      deduplicated: true,
    };
  }

  const settings = await getStoreSettings();

  // Check fulfillment method enabled
  if (input.fulfillment_method === 'delivery' && !settings.order_and_delivery.delivery_enabled) {
    throw new OrderCreationError('خدمة التوصيل غير متاحة حالياً. يمكنك اختيار الاستلام من المحل.', 400, 'DELIVERY_DISABLED');
  }
  if (input.fulfillment_method === 'pickup' && !settings.order_and_delivery.pickup_enabled) {
    throw new OrderCreationError('خدمة الاستلام من المحل غير مفعّلة حالياً.', 400, 'PICKUP_DISABLED');
  }

  // Validate delivery zone & address strictly
  let deliveryZoneName: string | null = null;
  if (input.fulfillment_method === 'delivery') {
    if (!input.delivery_zone_id) {
      throw new OrderCreationError('يرجى اختيار منطقة التوصيل.', 400, 'DELIVERY_ZONE_REQUIRED');
    }
    const zone = await getDeliveryZoneById(input.delivery_zone_id);
    if (!zone || !zone.is_active) {
      throw new OrderCreationError(
        'منطقة التوصيل المختارة غير مدعومة أو متوقفة حالياً. يمكنك اختيار منطقة أخرى أو الاستلام من المحل.',
        400,
        'DELIVERY_ZONE_INACTIVE'
      );
    }
    deliveryZoneName = zone.name;
    if (!input.address || input.address.trim().length < 5) {
      throw new OrderCreationError(
        'يرجى إدخال العنوان التفصيلي أو علامة مميزة لإتمام التوصيل.',
        400,
        'ADDRESS_REQUIRED'
      );
    }
  }

  // Validate payment method against enabled store methods
  const paymentMethod = settings.payment_methods.find(
    (m) => m.is_active && (m.id === input.payment_method_id || m.label === input.payment_method_id)
  );
  if (!paymentMethod) {
    throw new OrderCreationError('وسيلة الدفع المختارة غير مفعّلة.', 400, 'PAYMENT_METHOD_INVALID');
  }

  // Re-validate cart & prices on server
  const validation = await validateCartOnServer({
    items: input.items,
    fulfillment_method: input.fulfillment_method,
    delivery_zone_id: input.delivery_zone_id,
  });

  if (validation.hasUnavailableItems || !validation.pricing) {
    throw new OrderCreationError(
      'يوجد منتجات غير متوفرة أو غير صالحة في السلة. يرجى مراجعة السلة قبل المتابعة.',
      409,
      'CART_ITEMS_UNAVAILABLE',
      validation
    );
  }

  if (validation.requiresPriceConfirmation && !input.accept_price_updates) {
    throw new OrderCreationError(
      'تم تحديث سعر أحد المنتجات في السلة. يرجى مراجعة الأسعار الجديدة والموافقة عليها للمتابعة.',
      409,
      'PRICE_CHANGED',
      validation
    );
  }

  if (validation.minimumOrderError) {
    throw new OrderCreationError(validation.minimumOrderError, 400, 'MINIMUM_ORDER_NOT_MET', validation);
  }

  if (validation.pricing.grandTotal < 0) {
    throw new OrderCreationError('لا يمكن إنشاء طلب بإجمالي سالب.', 400, 'NEGATIVE_TOTAL');
  }

  const pricing = validation.pricing;

  // Transactional atomic order persistence (FR-008)
  const result = await withTransaction(async (client) => {
    // Re-check idempotency inside transaction
    const existingInTx = await client.query(
      `SELECT * FROM orders WHERE idempotency_key = $1`,
      [input.idempotency_key]
    );
    if (existingInTx.rows[0]) {
      return { row: existingInTx.rows[0], deduplicated: true };
    }

    // Upsert customer record
    const custRes = await client.query<{ id: string }>(
      `INSERT INTO customers (name, phone)
       VALUES ($1, $2)
       ON CONFLICT (phone) DO UPDATE SET name = EXCLUDED.name, updated_at = NOW()
       RETURNING id`,
      [input.customer_name.trim(), input.customer_phone.trim()]
    );
    const customerId = custRes.rows[0]!.id;

    // Atomic daily order sequence in Asia/Aden timezone
    const adenDate = getAdenDateKey(); // YYYY-MM-DD
    const seqRes = await client.query<{ last_seq: number }>(
      `INSERT INTO order_daily_sequences (order_date, last_seq)
       VALUES ($1::date, 1)
       ON CONFLICT (order_date) DO UPDATE
         SET last_seq = order_daily_sequences.last_seq + 1
       RETURNING last_seq`,
      [adenDate]
    );
    const seqNum = seqRes.rows[0]!.last_seq;
    const compactDate = adenDate.replace(/-/g, '');
    const publicOrderNumber = `AJ-${compactDate}-${String(seqNum).padStart(4, '0')}`;
    const publicId = crypto.randomBytes(16).toString('base64url');

    const orderInsert = await client.query(
      `INSERT INTO orders (
         public_id, public_order_number, idempotency_key, customer_id,
         customer_name_snapshot, customer_phone_snapshot,
         fulfillment_method, delivery_zone_id, delivery_zone_name_snapshot,
         address_snapshot, customer_notes,
         subtotal, discount_total, delivery_fee, grand_total,
         currency, payment_method_label, status
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,'awaiting_whatsapp')
       RETURNING *`,
      [
        publicId,
        publicOrderNumber,
        input.idempotency_key,
        customerId,
        input.customer_name.trim(),
        input.customer_phone.trim(),
        input.fulfillment_method,
        input.fulfillment_method === 'delivery' ? input.delivery_zone_id ?? null : null,
        input.fulfillment_method === 'delivery' ? deliveryZoneName : null,
        input.fulfillment_method === 'delivery' ? input.address?.trim() ?? null : null,
        input.customer_notes?.trim() || null,
        pricing.subtotal,
        pricing.discountTotal,
        pricing.deliveryFee,
        pricing.grandTotal,
        settings.currency_config.code,
        paymentMethod.label,
      ]
    );
    const orderRow = orderInsert.rows[0]!;
    const orderId = String(orderRow.id);

    // Look up original item_code for each product so it's snapshotted permanently
    const lineProductIds = Array.from(new Set(pricing.items.map((l) => l.productId)));
    const codeRows = await client.query<{ id: string; item_code: string | null }>(
      `SELECT id, item_code FROM products WHERE id = ANY($1::uuid[])`,
      [lineProductIds]
    );
    const codeByProdId = new Map<string, string | null>();
    for (const r of codeRows.rows) codeByProdId.set(r.id, r.item_code);

    // Insert immutable order items & addons snapshots
    for (const line of pricing.items) {
      const itemIns = await client.query<{ id: string }>(
        `INSERT INTO order_items (
           order_id, product_id, item_code_snapshot, product_name_snapshot, variant_name_snapshot,
           pricing_mode_snapshot, weight_grams,
           unit_price_snapshot, discount_amount_snapshot, offer_title_snapshot,
           quantity, line_total, notes
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
         RETURNING id`,
        [
          orderId,
          line.productId,
          codeByProdId.get(line.productId) ?? null,
          line.productNameAr,
          line.variantName,
          line.pricingMode,
          line.weightGrams,
          line.unitPrice,
          line.unitDiscount,
          line.appliedOfferTitle,
          line.quantity,
          line.lineTotal,
          line.notes,
        ]
      );
      const orderItemId = itemIns.rows[0]!.id;

      for (const addon of line.addons) {
        await client.query(
          `INSERT INTO order_item_addons (
             order_item_id, addon_name_snapshot, addon_price_snapshot, quantity
           )
           VALUES ($1,$2,$3,$4)`,
          [orderItemId, addon.nameAr, addon.price, addon.quantity]
        );
      }
    }

    // Initial status history entry
    await client.query(
      `INSERT INTO order_status_history (order_id, old_status, new_status, changed_by_name, note)
       VALUES ($1, NULL, 'awaiting_whatsapp', 'النظام', 'تم حفظ الطلب بنجاح وبانتظار تأكيد الكاشير عبر واتساب')`,
      [orderId]
    );

    return { row: orderRow, deduplicated: false };
  });

  return {
    order: await hydrateOrder(result.row, false),
    deduplicated: result.deduplicated,
  };
}

export interface PublicOrderConfirmationView {
  order: OrderDetailRecord;
  whatsappMessage: string;
  whatsappTargets: Array<{
    id: string;
    label: string;
    phone_e164: string;
    is_default: boolean;
    waMeUrl: string;
    webFallbackUrl: string;
  }>;
  currency: { code: string; symbol: string; decimals: number };
}

export async function getPublicOrderConfirmation(
  publicId: string
): Promise<PublicOrderConfirmationView | null> {
  if (!publicId || publicId.length < 16) return null;
  const res = await query(`SELECT * FROM orders WHERE public_id = $1`, [publicId]);
  const row = res.rows[0];
  if (!row) return null;

  const [order, activeContacts, settings] = await Promise.all([
    hydrateOrder(row, false),
    listWhatsAppContacts(true),
    getStoreSettings(),
  ]);

  const message = buildWhatsAppOrderMessage({
    storeName: `متجر ${settings.store_identity.name_ar}`,
    publicOrderNumber: order.public_order_number,
    orderDate: formatDateTimeAden(order.created_at),
    customerName: order.customer_name_snapshot,
    customerPhone: order.customer_phone_snapshot,
    fulfillmentMethod: order.fulfillment_method,
    deliveryZoneName: order.delivery_zone_name_snapshot,
    address: order.address_snapshot,
    paymentMethodLabel: order.payment_method_label,
    items: order.items.map((item) => ({
      itemCode: item.item_code_snapshot,
      productName: item.product_name_snapshot,
      variantName: item.variant_name_snapshot,
      pricingMode: item.pricing_mode_snapshot,
      weightGrams: item.weight_grams,
      addons: item.addons.map((a) => ({
        name: a.addon_name_snapshot,
        price: a.addon_price_snapshot,
        quantity: a.quantity,
      })),
      quantity: item.quantity,
      unitPrice: item.unit_price_snapshot,
      lineTotal: item.line_total,
      notes: item.notes,
    })),
    subtotal: order.subtotal,
    deliveryFee: order.delivery_fee,
    discountTotal: order.discount_total,
    grandTotal: order.grand_total,
    currencyCode: order.currency,
    currencyDecimals: settings.currency_config.decimals,
    customerNotes: order.customer_notes,
  });

  const whatsappTargets = activeContacts.map((c: WhatsAppContact) => ({
    id: c.id,
    label: c.label,
    phone_e164: c.phone_e164,
    is_default: c.is_default,
    waMeUrl: buildWhatsAppClickToChatUrl(c.phone_e164, message),
    webFallbackUrl: buildWhatsAppWebFallbackUrl(c.phone_e164, message),
  }));

  return {
    order,
    whatsappMessage: message,
    whatsappTargets,
    currency: settings.currency_config,
  };
}

export async function recordWhatsAppClick(
  publicId: string,
  contactId: string
): Promise<boolean> {
  const contactRes = await query<{ id: string }>(
    `SELECT id FROM whatsapp_contacts WHERE id = $1 AND is_active = TRUE`,
    [contactId]
  );
  if (contactRes.rows.length === 0) return false;

  // Record which WhatsApp contact the customer chose, WITHOUT confirming the order (FR-009)
  const upd = await query(
    `UPDATE orders
     SET selected_whatsapp_contact_id = $1,
         whatsapp_opened_at = COALESCE(whatsapp_opened_at, NOW())
     WHERE public_id = $2`,
    [contactId, publicId]
  );
  return (upd.rowCount ?? 0) > 0;
}

// ---------- Admin Orders & Reports ----------

export interface AdminOrderListItem {
  id: string;
  public_id: string;
  public_order_number: string;
  invoice_number: string | null;
  payment_status: 'unpaid' | 'paid' | 'refunded';
  customer_name_snapshot: string;
  customer_phone_snapshot: string;
  fulfillment_method: 'delivery' | 'pickup';
  delivery_zone_name_snapshot: string | null;
  grand_total: number;
  currency: string;
  status: OrderStatus;
  selected_whatsapp_contact_id: string | null;
  selected_whatsapp_label: string | null;
  item_count: number;
  items_preview?: Array<{
    item_code: string | null;
    name: string;
    pricing_mode?: 'fixed' | 'by_gram' | 'cashier_priced';
    weight_grams?: number | null;
    quantity: number;
    line_total: number;
  }>;
  created_at: string;
}

export async function listAdminOrders(filters: {
  search?: string;
  status?: string;
  fulfillment?: string;
  whatsappContactId?: string;
  dateFrom?: string;
  dateTo?: string;
  limit?: number;
  offset?: number;
} = {}): Promise<{ orders: AdminOrderListItem[]; total: number }> {
  const values: unknown[] = [];
  const where: string[] = [];

  if (filters.search && filters.search.trim()) {
    values.push(`%${filters.search.trim()}%`);
    const p = `$${values.length}`;
    where.push(
      `(o.public_order_number ILIKE ${p} OR o.customer_name_snapshot ILIKE ${p} OR o.customer_phone_snapshot ILIKE ${p})`
    );
  }
  if (filters.status) {
    values.push(filters.status);
    where.push(`o.status = $${values.length}`);
  }
  if (filters.fulfillment) {
    values.push(filters.fulfillment);
    where.push(`o.fulfillment_method = $${values.length}`);
  }
  if (filters.whatsappContactId) {
    values.push(filters.whatsappContactId);
    where.push(`o.selected_whatsapp_contact_id = $${values.length}`);
  }
  if (filters.dateFrom) {
    values.push(filters.dateFrom);
    where.push(`o.created_at >= $${values.length}::timestamptz`);
  }
  if (filters.dateTo) {
    values.push(filters.dateTo);
    where.push(`o.created_at <= $${values.length}::timestamptz`);
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const limit = Math.min(200, Math.max(1, filters.limit ?? 50));
  const offset = Math.max(0, filters.offset ?? 0);

  const countRes = await query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM orders o ${whereSql}`,
    values
  );

  values.push(limit, offset);
  const rowsRes = await query(
    `SELECT
       o.id, o.public_id, o.public_order_number, o.invoice_number, o.payment_status,
       o.customer_name_snapshot, o.customer_phone_snapshot,
       o.fulfillment_method, o.delivery_zone_name_snapshot,
       o.grand_total, o.currency, o.status,
       o.selected_whatsapp_contact_id,
       wc.label AS selected_whatsapp_label,
       COALESCE((SELECT SUM(oi.quantity)::int FROM order_items oi WHERE oi.order_id = o.id), 0) AS item_count,
       COALESCE(
         (SELECT json_agg(json_build_object(
            'item_code', oi.item_code_snapshot,
            'name', oi.product_name_snapshot,
            'pricing_mode', oi.pricing_mode_snapshot,
            'weight_grams', oi.weight_grams,
            'quantity', oi.quantity,
            'line_total', oi.line_total
          ) ORDER BY oi.id)
          FROM order_items oi WHERE oi.order_id = o.id),
         '[]'::json
       ) AS items_preview,
       o.created_at
     FROM orders o
     LEFT JOIN whatsapp_contacts wc ON wc.id = o.selected_whatsapp_contact_id
     ${whereSql}
     ORDER BY o.created_at DESC
     LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values
  );

  return {
    total: Number(countRes.rows[0]?.count ?? 0),
    orders: rowsRes.rows.map((r) => ({
      id: String(r.id),
      public_id: String(r.public_id),
      public_order_number: String(r.public_order_number),
      invoice_number: r.invoice_number ? String(r.invoice_number) : null,
      payment_status: (r.payment_status as 'unpaid' | 'paid' | 'refunded') ?? 'unpaid',
      customer_name_snapshot: String(r.customer_name_snapshot),
      customer_phone_snapshot: String(r.customer_phone_snapshot),
      fulfillment_method: r.fulfillment_method as 'delivery' | 'pickup',
      delivery_zone_name_snapshot: r.delivery_zone_name_snapshot
        ? String(r.delivery_zone_name_snapshot)
        : null,
      grand_total: Number(r.grand_total),
      currency: String(r.currency),
      status: r.status as OrderStatus,
      selected_whatsapp_contact_id: r.selected_whatsapp_contact_id
        ? String(r.selected_whatsapp_contact_id)
        : null,
      selected_whatsapp_label: r.selected_whatsapp_label
        ? String(r.selected_whatsapp_label)
        : null,
      item_count: Number(r.item_count ?? 0),
      items_preview: Array.isArray(r.items_preview)
        ? (r.items_preview as AdminOrderListItem['items_preview'])
        : [],
      created_at: String(r.created_at),
    })),
  };
}

export async function getAdminOrderById(id: string): Promise<OrderDetailRecord | null> {
  const res = await query(`SELECT * FROM orders WHERE id = $1`, [id]);
  if (!res.rows[0]) return null;
  return hydrateOrder(res.rows[0], true);
}

export async function updateOrderStatus(params: {
  orderId: string;
  newStatus: OrderStatus;
  note?: string | null;
  actor: { id: string; fullName: string; email: string };
}): Promise<OrderDetailRecord> {
  const updated = await withTransaction(async (client) => {
    const cur = await client.query<{ id: string; status: string; public_order_number: string }>(
      `SELECT id, status, public_order_number FROM orders WHERE id = $1 FOR UPDATE`,
      [params.orderId]
    );
    const existing = cur.rows[0];
    if (!existing) throw new Error('الطلب غير موجود.');

    await client.query(`UPDATE orders SET status = $1 WHERE id = $2`, [
      params.newStatus,
      params.orderId,
    ]);

    await client.query(
      `INSERT INTO order_status_history (order_id, old_status, new_status, changed_by, changed_by_name, note)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        params.orderId,
        existing.status,
        params.newStatus,
        params.actor.id,
        params.actor.fullName,
        params.note?.trim() || null,
      ]
    );

    return {
      oldStatus: existing.status,
      orderNumber: existing.public_order_number,
    };
  });

  await recordAuditLog({
    actorUserId: params.actor.id,
    actorEmail: params.actor.email,
    action: 'order.status_change',
    entityType: 'orders',
    entityId: params.orderId,
    beforeData: { status: updated.oldStatus },
    afterData: { status: params.newStatus, note: params.note ?? null },
  });

  return (await getAdminOrderById(params.orderId))!;
}

export async function updateOrderInternalNotes(params: {
  orderId: string;
  internalNotes: string;
  actor: { id: string; email: string };
}): Promise<OrderDetailRecord> {
  const cur = await query<{ internal_notes: string | null }>(
    `SELECT internal_notes FROM orders WHERE id = $1`,
    [params.orderId]
  );
  if (!cur.rows[0]) throw new Error('الطلب غير موجود.');

  await query(`UPDATE orders SET internal_notes = $1 WHERE id = $2`, [
    params.internalNotes,
    params.orderId,
  ]);

  await recordAuditLog({
    actorUserId: params.actor.id,
    actorEmail: params.actor.email,
    action: 'order.internal_notes',
    entityType: 'orders',
    entityId: params.orderId,
    beforeData: { internal_notes: cur.rows[0].internal_notes },
    afterData: { internal_notes: params.internalNotes },
  });

  return (await getAdminOrderById(params.orderId))!;
}

/**
 * Cashier official sales invoice conversion (Section 6).
 * Explicitly confirms payment collection in PostgreSQL (`payments` table + atomic `INV-YYYYMMDD-XXXX`).
 * WhatsApp message alone NEVER marks an order as paid.
 */
export async function convertOrderToSalesInvoice(params: {
  orderId: string;
  paymentMethod: string;
  collectedAmount?: number | null;
  notes?: string | null;
  actor: { id: string; fullName: string; email: string };
}): Promise<{ order: OrderDetailRecord; invoiceNumber: string; alreadyInvoiced: boolean }> {
  const txResult = await withTransaction(async (client) => {
    const cur = await client.query<{
      id: string;
      status: string;
      grand_total: string;
      currency: string;
      invoice_number: string | null;
      payment_status: string;
    }>(
      `SELECT id, status, grand_total, currency, invoice_number, payment_status
       FROM orders WHERE id = $1 FOR UPDATE`,
      [params.orderId]
    );
    const existing = cur.rows[0];
    if (!existing) throw new Error('الطلب غير موجود.');
    if (existing.status === 'cancelled') {
      throw new Error('لا يمكن تحويل طلب ملغي إلى فاتورة بيع.');
    }
    if (existing.invoice_number) {
      return {
        invoiceNumber: existing.invoice_number,
        alreadyInvoiced: true,
        oldStatus: existing.status,
        finalAmount: Number(existing.grand_total),
      };
    }

    const finalAmount =
      params.collectedAmount !== undefined &&
      params.collectedAmount !== null &&
      Number.isFinite(params.collectedAmount) &&
      params.collectedAmount >= 0
        ? params.collectedAmount
        : Number(existing.grand_total);

    const adenDate = getAdenDateKey();
    const seqRes = await client.query<{ last_seq: number }>(
      `INSERT INTO invoice_daily_sequences (invoice_date, last_seq)
       VALUES ($1::date, 1)
       ON CONFLICT (invoice_date) DO UPDATE
         SET last_seq = invoice_daily_sequences.last_seq + 1
       RETURNING last_seq`,
      [adenDate]
    );
    const seq = seqRes.rows[0]!.last_seq;
    const invoiceNumber = `INV-${adenDate.replace(/-/g, '')}-${String(seq).padStart(4, '0')}`;

    await client.query(
      `INSERT INTO payments (
         order_id, invoice_number, amount, currency, payment_method, status,
         collected_by, collected_by_name, notes
       )
       VALUES ($1, $2, $3, $4, $5, 'collected', $6, $7, $8)`,
      [
        params.orderId,
        invoiceNumber,
        finalAmount,
        existing.currency,
        params.paymentMethod,
        params.actor.id,
        params.actor.fullName,
        params.notes?.trim() || null,
      ]
    );

    await client.query(
      `UPDATE orders
       SET invoice_number = $1,
           invoiced_at = NOW(),
           invoiced_by = $2,
           grand_total = $3,
           payment_status = 'paid',
           status = 'paid'
       WHERE id = $4`,
      [invoiceNumber, params.actor.id, finalAmount, params.orderId]
    );

    await client.query(
      `INSERT INTO order_status_history (order_id, old_status, new_status, changed_by, changed_by_name, note)
       VALUES ($1, $2, 'paid', $3, $4, $5)`,
      [
        params.orderId,
        existing.status,
        params.actor.id,
        params.actor.fullName,
        `تم تأكيد التحصيل (${finalAmount} ${existing.currency}) وإصدار فاتورة بيع معتمدة رقم ${invoiceNumber} (${params.paymentMethod})${params.notes ? ` — ${params.notes}` : ''}`,
      ]
    );

    return { invoiceNumber, alreadyInvoiced: false, oldStatus: existing.status, finalAmount };
  });

  if (!txResult.alreadyInvoiced) {
    await recordAuditLog({
      actorUserId: params.actor.id,
      actorEmail: params.actor.email,
      action: 'order.convert_to_invoice',
      entityType: 'orders',
      entityId: params.orderId,
      beforeData: { status: txResult.oldStatus, payment_status: 'unpaid' },
      afterData: {
        status: 'paid',
        payment_status: 'paid',
        invoice_number: txResult.invoiceNumber,
        payment_method: params.paymentMethod,
      },
    });
  }

  return {
    order: (await getAdminOrderById(params.orderId))!,
    invoiceNumber: txResult.invoiceNumber,
    alreadyInvoiced: txResult.alreadyInvoiced,
  };
}

export interface ReportsSummary {
  ordersToday: number;
  ordersThisWeek: number;
  ordersThisMonth: number;
  totalOrdersCount: number;
  totalOrderValue: number; // Explicitly labeled "إجمالي الطلبات" (NOT collected revenue)
  nonCancelledOrderValue: number;
  byStatus: Array<{ status: string; count: number }>;
  byFulfillment: Array<{ fulfillment_method: string; count: number; total_value: number }>;
  topProducts: Array<{ product_name: string; total_quantity: number; total_value: number }>;
  activeWhatsAppCount: number;
}

export async function getOrdersReportsSummary(): Promise<ReportsSummary> {
  const [countsRes, byStatusRes, byFulfillRes, topProdRes, activeWaRes] = await Promise.all([
    query<{
      today_count: string;
      week_count: string;
      month_count: string;
      total_count: string;
      total_val: string;
      non_cancelled_val: string;
    }>(`
      SELECT
        COUNT(*) FILTER (
          WHERE (created_at AT TIME ZONE 'Asia/Aden')::date = (NOW() AT TIME ZONE 'Asia/Aden')::date
        )::text AS today_count,
        COUNT(*) FILTER (
          WHERE created_at >= NOW() - INTERVAL '7 days'
        )::text AS week_count,
        COUNT(*) FILTER (
          WHERE created_at >= NOW() - INTERVAL '30 days'
        )::text AS month_count,
        COUNT(*)::text AS total_count,
        COALESCE(SUM(grand_total), 0)::text AS total_val,
        COALESCE(SUM(grand_total) FILTER (WHERE status <> 'cancelled'), 0)::text AS non_cancelled_val
      FROM orders
    `),
    query<{ status: string; count: string }>(
      `SELECT status, COUNT(*)::text AS count FROM orders GROUP BY status ORDER BY count DESC`
    ),
    query<{ fulfillment_method: string; count: string; total_value: string }>(
      `SELECT fulfillment_method, COUNT(*)::text AS count, COALESCE(SUM(grand_total), 0)::text AS total_value
       FROM orders
       GROUP BY fulfillment_method`
    ),
    query<{ product_name: string; total_quantity: string; total_value: string }>(
      `SELECT
         oi.product_name_snapshot AS product_name,
         SUM(oi.quantity)::text AS total_quantity,
         COALESCE(SUM(oi.line_total), 0)::text AS total_value
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.status <> 'cancelled'
       GROUP BY oi.product_name_snapshot
       ORDER BY SUM(oi.quantity) DESC
       LIMIT 10`
    ),
    query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM whatsapp_contacts WHERE is_active = TRUE`
    ),
  ]);

  const c = countsRes.rows[0];
  return {
    ordersToday: Number(c?.today_count ?? 0),
    ordersThisWeek: Number(c?.week_count ?? 0),
    ordersThisMonth: Number(c?.month_count ?? 0),
    totalOrdersCount: Number(c?.total_count ?? 0),
    totalOrderValue: Number(c?.total_val ?? 0),
    nonCancelledOrderValue: Number(c?.non_cancelled_val ?? 0),
    byStatus: byStatusRes.rows.map((r) => ({ status: r.status, count: Number(r.count) })),
    byFulfillment: byFulfillRes.rows.map((r) => ({
      fulfillment_method: r.fulfillment_method,
      count: Number(r.count),
      total_value: Number(r.total_value),
    })),
    topProducts: topProdRes.rows.map((r) => ({
      product_name: r.product_name,
      total_quantity: Number(r.total_quantity),
      total_value: Number(r.total_value),
    })),
    activeWhatsAppCount: Number(activeWaRes.rows[0]?.count ?? 0),
  };
}

export async function exportOrdersCsv(filters: {
  status?: string;
  fulfillment?: string;
  dateFrom?: string;
  dateTo?: string;
}): Promise<string> {
  const { orders } = await listAdminOrders({
    ...filters,
    limit: 5000,
    offset: 0,
  });

  const headers = [
    'رقم الطلب',
    'تاريخ الإنشاء',
    'الحالة',
    'اسم العميل',
    'هاتف العميل',
    'طريقة الاستلام',
    'منطقة التوصيل',
    'عدد الأصناف',
    'الإجمالي',
    'العملة',
    'واتساب المختار',
  ];

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...orders.map((o) =>
      [
        o.public_order_number,
        o.created_at,
        o.status,
        o.customer_name_snapshot,
        o.customer_phone_snapshot,
        o.fulfillment_method === 'delivery' ? 'توصيل' : 'استلام من المحل',
        o.delivery_zone_name_snapshot ?? '',
        o.item_count,
        o.grand_total,
        o.currency,
        o.selected_whatsapp_label ?? '',
      ]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];

  // UTF-8 BOM for clean Arabic display in Excel
  return `\uFEFF${lines.join('\r\n')}`;
}
