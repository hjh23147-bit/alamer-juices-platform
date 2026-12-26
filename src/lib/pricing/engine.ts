/**
 * Exact integer minor-unit pricing engine (hundredths of currency unit).
 * Eliminates floating-point rounding drift and enforces:
 * 1. Variant price overrides base price when selected.
 * 2. At most ONE best active offer applies to any product (never double-discounted).
 * 3. Line total = (unit_price - unit_discount + sum(addon_prices)) * quantity.
 * 4. Delivery fee is 0 for pickup; free delivery threshold applies only when enabled.
 * 5. Grand total is never negative.
 */

export type DiscountType = 'special_price' | 'percentage' | 'fixed_amount';

export interface ActiveOfferRule {
  id: string;
  title: string;
  discountType: DiscountType;
  discountValue: number; // major units or percentage 0..100
  productIds: string[];
  categoryIds: string[];
}

export interface PricedAddonInput {
  id: string;
  nameAr: string;
  price: number; // major units
  quantity: number;
}

export type ProductPricingMode = 'fixed' | 'by_gram' | 'cashier_priced';

export interface PricedLineInput {
  productId: string;
  categoryId: string;
  productNameAr: string;
  variantId?: string | null;
  variantName?: string | null;
  pricingMode?: ProductPricingMode;
  weightGrams?: number | null;
  unitPrice: number; // server-verified major units (0 for by_gram/cashier_priced)
  quantity: number;
  addons: PricedAddonInput[];
  notes?: string | null;
}

export interface PricedLineOutput {
  productId: string;
  productNameAr: string;
  variantId: string | null;
  variantName: string | null;
  pricingMode: ProductPricingMode;
  weightGrams: number | null;
  unitPrice: number;
  unitDiscount: number;
  appliedOfferId: string | null;
  appliedOfferTitle: string | null;
  addonsUnitTotal: number;
  quantity: number;
  lineSubtotalBeforeDiscount: number;
  lineDiscountTotal: number;
  lineTotal: number;
  addons: PricedAddonInput[];
  notes: string | null;
}

export interface OrderPricingOutput {
  items: PricedLineOutput[];
  subtotal: number;
  discountTotal: number;
  deliveryFee: number;
  freeDeliveryApplied: boolean;
  grandTotal: number;
  hasCashierPricedItems: boolean;
}

export function toMinorUnits(amount: number): number {
  if (!Number.isFinite(amount)) {
    throw new Error('Invalid monetary amount.');
  }
  return Math.round(amount * 100);
}

export function fromMinorUnits(minor: number): number {
  return Math.round(minor) / 100;
}

export function computeBestUnitDiscountMinor(
  unitPriceMinor: number,
  productId: string,
  categoryId: string,
  activeOffers: ActiveOfferRule[]
): { discountMinor: number; offerId: string | null; offerTitle: string | null } {
  let bestDiscount = 0;
  let bestOfferId: string | null = null;
  let bestOfferTitle: string | null = null;

  for (const offer of activeOffers) {
    const matchesProduct = offer.productIds.includes(productId);
    const matchesCategory = offer.categoryIds.includes(categoryId);
    if (!matchesProduct && !matchesCategory) continue;

    let discountMinor = 0;
    if (offer.discountType === 'percentage') {
      const pct = Math.min(100, Math.max(0, offer.discountValue));
      discountMinor = Math.round((unitPriceMinor * pct) / 100);
    } else if (offer.discountType === 'fixed_amount') {
      discountMinor = Math.min(unitPriceMinor, Math.max(0, toMinorUnits(offer.discountValue)));
    } else if (offer.discountType === 'special_price') {
      const specialMinor = Math.max(0, toMinorUnits(offer.discountValue));
      discountMinor = specialMinor < unitPriceMinor ? unitPriceMinor - specialMinor : 0;
    }

    if (discountMinor > bestDiscount) {
      bestDiscount = discountMinor;
      bestOfferId = offer.id;
      bestOfferTitle = offer.title;
    }
  }

  return {
    discountMinor: Math.min(unitPriceMinor, bestDiscount),
    offerId: bestOfferId,
    offerTitle: bestOfferTitle,
  };
}

export function calculateOrderPricing(params: {
  items: PricedLineInput[];
  activeOffers: ActiveOfferRule[];
  fulfillmentMethod: 'delivery' | 'pickup';
  deliveryZoneFee: number;
  freeDeliveryEnabled: boolean;
  freeDeliveryThreshold: number;
}): OrderPricingOutput {
  if (params.items.length === 0) {
    throw new Error('لا يمكن حساب طلب فارغ.');
  }

  let subtotalMinor = 0;
  let discountTotalMinor = 0;
  let hasCashierPricedItems = false;
  const pricedItems: PricedLineOutput[] = [];

  for (const item of params.items) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1) {
      throw new Error('كمية المنتج غير صالحة.');
    }
    const pricingMode: ProductPricingMode = item.pricingMode ?? 'fixed';
    const isDeferred = pricingMode === 'by_gram' || pricingMode === 'cashier_priced';
    if (isDeferred) hasCashierPricedItems = true;

    const unitPriceMinor = isDeferred ? 0 : toMinorUnits(item.unitPrice);
    if (unitPriceMinor < 0) {
      throw new Error('سعر المنتج لا يمكن أن يكون سالباً.');
    }

    let addonsUnitMinor = 0;
    for (const addon of item.addons) {
      const addonPriceMinor = toMinorUnits(addon.price);
      if (addonPriceMinor < 0 || !Number.isInteger(addon.quantity) || addon.quantity < 1) {
        throw new Error('بيانات الإضافة غير صالحة.');
      }
      addonsUnitMinor += addonPriceMinor * addon.quantity;
    }

    const { discountMinor, offerId, offerTitle } = isDeferred
      ? { discountMinor: 0, offerId: null, offerTitle: null }
      : computeBestUnitDiscountMinor(
          unitPriceMinor,
          item.productId,
          item.categoryId,
          params.activeOffers
        );

    const lineBeforeDiscountMinor = (unitPriceMinor + addonsUnitMinor) * item.quantity;
    const lineDiscountMinor = discountMinor * item.quantity;
    const lineTotalMinor = Math.max(0, lineBeforeDiscountMinor - lineDiscountMinor);

    subtotalMinor += lineBeforeDiscountMinor;
    discountTotalMinor += lineDiscountMinor;

    pricedItems.push({
      productId: item.productId,
      productNameAr: item.productNameAr,
      variantId: item.variantId ?? null,
      variantName: item.variantName ?? null,
      pricingMode,
      weightGrams: pricingMode === 'by_gram' ? item.weightGrams ?? null : null,
      unitPrice: fromMinorUnits(unitPriceMinor),
      unitDiscount: fromMinorUnits(discountMinor),
      appliedOfferId: offerId,
      appliedOfferTitle: offerTitle,
      addonsUnitTotal: fromMinorUnits(addonsUnitMinor),
      quantity: item.quantity,
      lineSubtotalBeforeDiscount: fromMinorUnits(lineBeforeDiscountMinor),
      lineDiscountTotal: fromMinorUnits(lineDiscountMinor),
      lineTotal: fromMinorUnits(lineTotalMinor),
      addons: item.addons,
      notes: item.notes ?? null,
    });
  }

  const afterDiscountMinor = Math.max(0, subtotalMinor - discountTotalMinor);

  let deliveryFeeMinor = 0;
  let freeDeliveryApplied = false;

  if (params.fulfillmentMethod === 'delivery') {
    const rawZoneFeeMinor = Math.max(0, toMinorUnits(params.deliveryZoneFee));
    const thresholdMinor = Math.max(0, toMinorUnits(params.freeDeliveryThreshold));

    if (params.freeDeliveryEnabled && thresholdMinor > 0 && afterDiscountMinor >= thresholdMinor) {
      deliveryFeeMinor = 0;
      freeDeliveryApplied = true;
    } else {
      deliveryFeeMinor = rawZoneFeeMinor;
    }
  }

  const grandTotalMinor = Math.max(0, afterDiscountMinor + deliveryFeeMinor);

  return {
    items: pricedItems,
    subtotal: fromMinorUnits(subtotalMinor),
    discountTotal: fromMinorUnits(discountTotalMinor),
    deliveryFee: fromMinorUnits(deliveryFeeMinor),
    freeDeliveryApplied,
    grandTotal: fromMinorUnits(grandTotalMinor),
    hasCashierPricedItems,
  };
}
