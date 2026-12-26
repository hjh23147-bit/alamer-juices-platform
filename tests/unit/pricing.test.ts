import { describe, expect, it } from 'vitest';
import {
  calculateOrderPricing,
  computeBestUnitDiscountMinor,
  fromMinorUnits,
  toMinorUnits,
  type ActiveOfferRule,
} from '@/lib/pricing/engine';

describe('Pricing Engine (Exact Integer Minor-Unit Arithmetic)', () => {
  it('avoids floating-point drift on decimal additions', () => {
    const result = calculateOrderPricing({
      items: [
        {
          productId: 'p1',
          categoryId: 'c1',
          productNameAr: 'عصير',
          unitPrice: 0.1,
          quantity: 3,
          addons: [{ id: 'a1', nameAr: 'إضافة', price: 0.2, quantity: 1 }],
        },
      ],
      activeOffers: [],
      fulfillmentMethod: 'pickup',
      deliveryZoneFee: 500,
      freeDeliveryEnabled: false,
      freeDeliveryThreshold: 0,
    });

    expect(result.subtotal).toBe(0.9);
    expect(result.deliveryFee).toBe(0);
    expect(result.grandTotal).toBe(0.9);
  });

  it('calculates variants, addons, quantities, and delivery fee accurately', () => {
    const result = calculateOrderPricing({
      items: [
        {
          productId: 'p1',
          categoryId: 'c1',
          productNameAr: 'خوخ مع برتقال',
          variantId: 'v1',
          variantName: 'كبير',
          unitPrice: 1500,
          quantity: 2,
          addons: [
            { id: 'a1', nameAr: 'مكسرات', price: 300, quantity: 1 },
            { id: 'a2', nameAr: 'عسل', price: 200, quantity: 1 },
          ],
        },
      ],
      activeOffers: [],
      fulfillmentMethod: 'delivery',
      deliveryZoneFee: 500,
      freeDeliveryEnabled: false,
      freeDeliveryThreshold: 0,
    });

    // (1500 + 300 + 200) * 2 = 4000 subtotal + 500 delivery = 4500
    expect(result.subtotal).toBe(4000);
    expect(result.discountTotal).toBe(0);
    expect(result.deliveryFee).toBe(500);
    expect(result.grandTotal).toBe(4500);
  });

  it('applies only the single best offer and never double-discounts the same product', () => {
    const offers: ActiveOfferRule[] = [
      {
        id: 'o1',
        title: 'خصم 10%',
        discountType: 'percentage',
        discountValue: 10,
        productIds: ['p1'],
        categoryIds: [],
      },
      {
        id: 'o2',
        title: 'خصم ثابت 400',
        discountType: 'fixed_amount',
        discountValue: 400,
        productIds: [],
        categoryIds: ['c1'],
      },
      {
        id: 'o3',
        title: 'سعر خاص 1200',
        discountType: 'special_price',
        discountValue: 1200,
        productIds: ['p1'],
        categoryIds: [],
      },
    ];

    // Unit price 1500: o1 = 150, o2 = 400, o3 = 300 => best single discount is 400 (not 850!)
    const best = computeBestUnitDiscountMinor(toMinorUnits(1500), 'p1', 'c1', offers);
    expect(fromMinorUnits(best.discountMinor)).toBe(400);
    expect(best.offerId).toBe('o2');

    const priced = calculateOrderPricing({
      items: [
        {
          productId: 'p1',
          categoryId: 'c1',
          productNameAr: 'كوكتيل الأمير',
          unitPrice: 1500,
          quantity: 2,
          addons: [],
        },
      ],
      activeOffers: offers,
      fulfillmentMethod: 'pickup',
      deliveryZoneFee: 500,
      freeDeliveryEnabled: false,
      freeDeliveryThreshold: 0,
    });

    expect(priced.subtotal).toBe(3000);
    expect(priced.discountTotal).toBe(800);
    expect(priced.grandTotal).toBe(2200);
  });

  it('waives delivery fee when free delivery threshold is met', () => {
    const priced = calculateOrderPricing({
      items: [
        {
          productId: 'p1',
          categoryId: 'c1',
          productNameAr: 'بوكس الموسم',
          unitPrice: 6000,
          quantity: 1,
          addons: [],
        },
      ],
      activeOffers: [],
      fulfillmentMethod: 'delivery',
      deliveryZoneFee: 1000,
      freeDeliveryEnabled: true,
      freeDeliveryThreshold: 5000,
    });

    expect(priced.freeDeliveryApplied).toBe(true);
    expect(priced.deliveryFee).toBe(0);
    expect(priced.grandTotal).toBe(6000);
  });

  it('always sets delivery fee to 0 for store pickup', () => {
    const priced = calculateOrderPricing({
      items: [
        {
          productId: 'p1',
          categoryId: 'c1',
          productNameAr: 'زجاج الخوخ',
          unitPrice: 1200,
          quantity: 1,
          addons: [],
        },
      ],
      activeOffers: [],
      fulfillmentMethod: 'pickup',
      deliveryZoneFee: 1000,
      freeDeliveryEnabled: false,
      freeDeliveryThreshold: 0,
    });

    expect(priced.deliveryFee).toBe(0);
    expect(priced.grandTotal).toBe(1200);
  });
});
