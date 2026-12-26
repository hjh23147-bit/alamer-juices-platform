import { describe, expect, it } from 'vitest';
import {
  buildWhatsAppClickToChatUrl,
  buildWhatsAppOrderMessage,
  buildWhatsAppWebFallbackUrl,
  normalizePhoneForWaMe,
} from '@/lib/whatsapp/formatter';

describe('WhatsApp Click-to-Chat Formatter (FR-009)', () => {
  it('normalizes both official Alamer Juices E.164 numbers by removing +', () => {
    expect(normalizePhoneForWaMe('+967776655876')).toBe('967776655876');
    expect(normalizePhoneForWaMe('+967777467577')).toBe('967777467577');
  });

  it('rejects malformed phone numbers', () => {
    expect(() => normalizePhoneForWaMe('776655876')).toThrow();
    expect(() => normalizePhoneForWaMe('+000')).toThrow();
  });

  it('builds a complete structured Arabic order message and identical URLs for both numbers', () => {
    const message = buildWhatsAppOrderMessage({
      storeName: 'متجر عصائر الأمير',
      publicOrderNumber: 'AJ-20261224-0001',
      orderDate: '2026/12/24 - 08:30 م',
      customerName: 'أحمد علي',
      customerPhone: '771234567',
      fulfillmentMethod: 'delivery',
      deliveryZoneName: 'الأصبحي – شارع المقالح',
      address: 'بجوار الشلال مول عمارة 5',
      paymentMethodLabel: 'الدفع نقداً عند الاستلام',
      items: [
        {
          itemCode: '104',
          productName: 'خوخ مع برتقال',
          variantName: 'كبير',
          addons: [{ name: 'مكسرات', price: 300, quantity: 1 }],
          quantity: 2,
          unitPrice: 1200,
          lineTotal: 3000,
          notes: 'بدون سكر',
        },
      ],
      subtotal: 3000,
      deliveryFee: 500,
      discountTotal: 0,
      grandTotal: 3500,
      currencyCode: 'YER',
      currencyDecimals: 0,
      customerNotes: 'الاتصال عند الوصول',
    });

    expect(message).toContain('متجر عصائر الأمير');
    expect(message).toContain('طلب جديد');
    expect(message).toContain('AJ-20261224-0001');
    expect(message).toContain('التاريخ:');
    expect(message).toContain('الرقم: 104');
    expect(message).toContain('أحمد علي');
    expect(message).toContain('771234567');
    expect(message).toContain('توصيل');
    expect(message).toContain('الأصبحي – شارع المقالح');
    expect(message).toContain('بجوار الشلال مول عمارة 5');
    expect(message).toContain('خوخ مع برتقال');
    expect(message).toContain('كبير');
    expect(message).toContain('مكسرات');
    expect(message).toContain('الكمية: 2');
    expect(message).toContain('3,500 YER');
    expect(message).toContain('الاتصال عند الوصول');

    const url1 = buildWhatsAppClickToChatUrl('+967776655876', message);
    const url2 = buildWhatsAppClickToChatUrl('+967777467577', message);
    const web1 = buildWhatsAppWebFallbackUrl('+967776655876', message);

    expect(url1.startsWith('https://wa.me/967776655876?text=')).toBe(true);
    expect(url2.startsWith('https://wa.me/967777467577?text=')).toBe(true);
    expect(web1.startsWith('https://web.whatsapp.com/send?phone=967776655876&text=')).toBe(true);

    // Same encoded message payload on both official numbers
    expect(url1.split('?text=')[1]).toBe(url2.split('?text=')[1]);
    expect(decodeURIComponent(url1.split('?text=')[1]!)).toBe(message);
  });

  it('formats by-gram weight items with requested grams and cashier settlement notice', () => {
    const msg = buildWhatsAppOrderMessage({
      storeName: 'متجر عصائر الأمير',
      publicOrderNumber: 'AJ-20261226-0002',
      customerName: 'خالد',
      customerPhone: '771234567',
      fulfillmentMethod: 'pickup',
      paymentMethodLabel: 'الدفع المباشر في المحل',
      items: [
        {
          itemCode: '901',
          productName: 'كيلو مانجو طبيعي',
          pricingMode: 'by_gram',
          weightGrams: 750,
          addons: [],
          quantity: 1,
          unitPrice: 0,
          lineTotal: 0,
        },
      ],
      subtotal: 0,
      deliveryFee: 0,
      discountTotal: 0,
      grandTotal: 0,
      currencyCode: 'YER',
      currencyDecimals: 0,
    });
    expect(msg).toContain('الرقم: 901');
    expect(msg).toContain('الوزن المطلوب: 750 جرام');
    expect(msg).toContain('السعر: يُحتسب عند الكاشير عند السداد');
  });
});
