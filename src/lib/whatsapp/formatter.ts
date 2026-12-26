export interface WhatsAppOrderItemSummary {
  itemCode?: string | null;
  productName: string;
  variantName?: string | null;
  pricingMode?: 'fixed' | 'by_gram' | 'cashier_priced';
  weightGrams?: number | null;
  addons: Array<{ name: string; price: number; quantity: number }>;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  notes?: string | null;
}

export interface WhatsAppOrderMessageInput {
  storeName?: string;
  publicOrderNumber: string;
  orderDate?: string;
  customerName: string;
  customerPhone: string;
  fulfillmentMethod: 'delivery' | 'pickup';
  deliveryZoneName?: string | null;
  address?: string | null;
  paymentMethodLabel: string;
  items: WhatsAppOrderItemSummary[];
  subtotal: number;
  deliveryFee: number;
  discountTotal: number;
  grandTotal: number;
  currencyCode: string;
  currencyDecimals?: number;
  customerNotes?: string | null;
}

export function normalizePhoneForWaMe(phoneE164: string): string {
  const cleaned = phoneE164.trim();
  if (!/^\+[1-9][0-9]{7,14}$/.test(cleaned)) {
    throw new Error('رقم واتساب غير صالح؛ يجب أن يكون بصيغة دولية E.164 مثل +967776655876');
  }
  return cleaned.slice(1);
}

export function formatAmountPlain(amount: number, decimals = 0): string {
  return Number(amount).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function buildWhatsAppOrderMessage(input: WhatsAppOrderMessageInput): string {
  const decimals = input.currencyDecimals ?? 0;
  const storeName = input.storeName?.trim() || 'متجر عصائر الأمير';
  const fulfillmentAr =
    input.fulfillmentMethod === 'delivery' ? 'توصيل' : 'استلام من المحل';

  const addressLine =
    input.fulfillmentMethod === 'delivery'
      ? [input.deliveryZoneName, input.address].filter(Boolean).join(' — ')
      : 'الاستلام مباشرة من المحل';

  const lines: string[] = [
    storeName,
    'طلب جديد',
    '',
    `رقم الطلب: ${input.publicOrderNumber}`,
  ];

  if (input.orderDate) {
    lines.push(`التاريخ: ${input.orderDate}`);
  }

  lines.push('');
  lines.push('الأصناف:');

  let hasCashierPriced = false;
  input.items.forEach((item, index) => {
    const variantPart = item.variantName ? ` (${item.variantName})` : '';
    const addonsPart =
      item.addons.length > 0
        ? ` + إضافات: ${item.addons.map((a) => (a.quantity > 1 ? `${a.name} ×${a.quantity}` : a.name)).join('، ')}`
        : '';
    lines.push(`${index + 1}) ${item.productName}${variantPart}${addonsPart}`);
    if (item.itemCode) {
      lines.push(`الرقم: ${item.itemCode}`);
    }
    if (item.pricingMode === 'by_gram') {
      hasCashierPriced = true;
      const gramsText = item.weightGrams ? `${item.weightGrams} جرام` : 'حسب الوزن';
      lines.push(`الوزن المطلوب: ${gramsText}${item.quantity > 1 ? ` (العدد: ${item.quantity})` : ''}`);
      lines.push('السعر: يُحتسب عند الكاشير عند السداد');
    } else if (item.pricingMode === 'cashier_priced') {
      hasCashierPriced = true;
      lines.push(`الكمية: ${item.quantity}`);
      lines.push('السعر: يُحتسب عند الكاشير عند السداد');
    } else {
      lines.push(`السعر: ${formatAmountPlain(item.unitPrice, decimals)} ${input.currencyCode}`);
      lines.push(`الكمية: ${item.quantity}`);
      lines.push(`الإجمالي: ${formatAmountPlain(item.lineTotal, decimals)} ${input.currencyCode}`);
    }
    if (item.notes) {
      lines.push(`ملاحظة الصنف: ${item.notes}`);
    }
    lines.push('');
  });

  lines.push(`المجموع الفرعي: ${formatAmountPlain(input.subtotal, decimals)} ${input.currencyCode}`);
  if (input.deliveryFee > 0 || input.fulfillmentMethod === 'delivery') {
    lines.push(`رسوم التوصيل: ${formatAmountPlain(input.deliveryFee, decimals)} ${input.currencyCode}`);
  }
  if (input.discountTotal > 0) {
    lines.push(`الخصم: ${formatAmountPlain(input.discountTotal, decimals)} ${input.currencyCode}`);
  }
  lines.push(
    `الإجمالي النهائي: ${formatAmountPlain(input.grandTotal, decimals)} ${input.currencyCode}${
      hasCashierPriced ? ' (+ سعر أصناف الجرام/الوزن يُحتسب عند الكاشير عند السداد)' : ''
    }`
  );
  lines.push('');
  lines.push(`اسم العميل: ${input.customerName}`);
  lines.push(`رقم العميل: ${input.customerPhone}`);
  lines.push(`طريقة الاستلام: ${fulfillmentAr}`);
  lines.push(`العنوان/المنطقة: ${addressLine}`);
  lines.push(`وسيلة الدفع: ${input.paymentMethodLabel}`);
  lines.push(
    `ملاحظات: ${input.customerNotes && input.customerNotes.trim().length > 0 ? input.customerNotes.trim() : 'لا توجد'}`
  );

  return lines.join('\n');
}

export function buildWhatsAppClickToChatUrl(phoneE164: string, message: string): string {
  const digits = normalizePhoneForWaMe(phoneE164);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildWhatsAppWebFallbackUrl(phoneE164: string, message: string): string {
  const digits = normalizePhoneForWaMe(phoneE164);
  return `https://web.whatsapp.com/send?phone=${digits}&text=${encodeURIComponent(message)}`;
}
