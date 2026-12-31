'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, CheckCircle2, Lock, MessageCircle, Store, Truck } from 'lucide-react';
import { useCart } from '@/components/shared/CartProvider';
import { ApiClientError, apiFetch } from '@/lib/client/api';
import { formatCurrency } from '@/lib/utils/arabic';
import { buildWhatsAppClickToChatUrl, buildWhatsAppOrderMessage } from '@/lib/whatsapp/formatter';
import { type DeliveryZone } from '@/services/delivery.service';
import { type CartValidationResult, type OrderDetailRecord } from '@/services/orders.service';
import { type StoreSettingsBundle, type WhatsAppContact } from '@/services/settings.service';

interface BootstrapPayload {
  settings: StoreSettingsBundle;
  deliveryZones: DeliveryZone[];
  whatsappContacts: WhatsAppContact[];
}

export default function CheckoutPage() {
  const router = useRouter();
  const { items, hydrated, clearCart, updateItemUnitPrice, notify } = useCart();

  const [bootstrap, setBootstrap] = useState<BootstrapPayload | null>(null);
  const [validation, setValidation] = useState<CartValidationResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [fulfillmentMethod, setFulfillmentMethod] = useState<'delivery' | 'pickup'>('delivery');
  const [deliveryZoneId, setDeliveryZoneId] = useState('');
  const [address, setAddress] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');
  const [paymentMethodId, setPaymentMethodId] = useState('');
  const [acceptPriceUpdates, setAcceptPriceUpdates] = useState(false);
  const [fallbackWhatsAppReady, setFallbackWhatsAppReady] = useState(false);

  // Stable idempotency key per checkout session prevents duplicate orders on double-click / retries
  const idempotencyKeyRef = useRef<string>(
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? `ord-${crypto.randomUUID()}`
      : `ord-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`
  );

  useEffect(() => {
    let active = true;
    apiFetch<BootstrapPayload>('/api/store/bootstrap')
      .then((data) => {
        if (!active) return;
        setBootstrap(data);
        const activeMethods = data.settings.payment_methods.filter((m) => m.is_active);
        if (activeMethods[0]) setPaymentMethodId(activeMethods[0].id);

        if (data.settings.order_and_delivery.delivery_enabled && data.deliveryZones.length > 0) {
          setFulfillmentMethod('delivery');
          setDeliveryZoneId(data.deliveryZones[0]!.id);
        } else {
          setFulfillmentMethod('pickup');
        }
      })
      .catch(() => {
        if (active) setError('تعذر تحميل إعدادات المتجر. يرجى إعادة المحاولة.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated || items.length === 0) return;
    let active = true;
    apiFetch<CartValidationResult>('/api/cart/validate', {
      method: 'POST',
      skipCsrf: true,
      body: JSON.stringify({
        fulfillment_method: fulfillmentMethod,
        delivery_zone_id: fulfillmentMethod === 'delivery' && deliveryZoneId ? deliveryZoneId : null,
        items: items.map((i) => ({
          product_id: i.productId,
          variant_id: i.variantId,
          quantity: i.quantity,
          weight_grams: i.weightGrams ?? null,
          addons: i.addons.map((a) => ({ addon_id: a.addonId, quantity: a.quantity })),
          notes: i.notes,
          client_unit_price: i.unitPrice,
        })),
      }),
    })
      .then((res) => {
        if (active) setValidation(res);
      })
      .catch(() => {
        if (active) setError('تعذر التحقق من الأسعار من الخادم. يرجى التأكد من اتصالك بالإنترنت.');
      });
    return () => {
      active = false;
    };
  }, [hydrated, items, fulfillmentMethod, deliveryZoneId]);

  const activePaymentMethods = useMemo(
    () => bootstrap?.settings.payment_methods.filter((m) => m.is_active) ?? [],
    [bootstrap]
  );

  const selectedZone = useMemo(
    () => bootstrap?.deliveryZones.find((z) => z.id === deliveryZoneId) ?? null,
    [bootstrap, deliveryZoneId]
  );

  if (!hydrated || loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-brand-muted">
        جاري تجهيز صفحة إتمام الطلب...
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-14 text-center">
        <div className="card-luxury p-8">
          <h1 className="text-xl font-extrabold text-brand-ivory">لا توجد منتجات في السلة</h1>
          <Link href="/menu" className="btn-gold mt-5">
            العودة إلى القائمة
          </Link>
        </div>
      </div>
    );
  }

  const currency = bootstrap?.settings.currency_config ?? { code: 'YER', symbol: 'ر.ي', decimals: 0 };
  const noActiveWhatsApp = (bootstrap?.whatsappContacts.length ?? 0) === 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setError('لا يمكن إنشاء طلب جديد بدون اتصال بالإنترنت.');
      return;
    }

    if (customerName.trim().length < 2) {
      setError('يرجى إدخال اسم العميل.');
      return;
    }
    if (customerPhone.trim().length < 7) {
      setError('يرجى إدخال رقم هاتف صحيح للتواصل.');
      return;
    }
    if (fulfillmentMethod === 'delivery') {
      if (!deliveryZoneId) {
        setError('يرجى اختيار منطقة التوصيل أو التحويل إلى الاستلام من المحل.');
        return;
      }
      if (address.trim().length < 5) {
        setError('يرجى إدخال العنوان التفصيلي أو علامة مميزة لإتمام التوصيل.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const response = await apiFetch<{ order: OrderDetailRecord; deduplicated: boolean }>(
        '/api/orders',
        {
          method: 'POST',
          skipCsrf: true,
          body: JSON.stringify({
            idempotency_key: idempotencyKeyRef.current,
            customer_name: customerName.trim(),
            customer_phone: customerPhone.trim(),
            fulfillment_method: fulfillmentMethod,
            delivery_zone_id: fulfillmentMethod === 'delivery' ? deliveryZoneId : null,
            address: fulfillmentMethod === 'delivery' ? address.trim() : null,
            customer_notes: customerNotes.trim() || null,
            payment_method_id: paymentMethodId,
            accept_price_updates: acceptPriceUpdates,
            items: items.map((i) => ({
              product_id: i.productId,
              variant_id: i.variantId,
              quantity: i.quantity,
              weight_grams: i.weightGrams ?? null,
              addons: i.addons.map((a) => ({ addon_id: a.addonId, quantity: a.quantity })),
              notes: i.notes,
              client_unit_price: i.unitPrice,
            })),
          }),
        }
      );

      clearCart();
      notify('تم حفظ الطلب بنجاح. اختر رقم واتساب لإرساله.');
      router.push(`/order/${encodeURIComponent(response.order.public_id)}`);
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'PRICE_CHANGED' && err.details) {
        const val = err.details as CartValidationResult;
        setValidation(val);
        setError(err.message);
      } else if (err instanceof ApiClientError && err.code === 'DB_UNAVAILABLE') {
        setFallbackWhatsAppReady(true);
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('تعذر إتمام الطلب حالياً. لم تُفقد سلتك.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const applyServerPrices = () => {
    if (!validation) return;
    for (const issue of validation.issues) {
      if (issue.type === 'price_changed' && issue.new_price !== undefined) {
        const line = items[issue.index];
        if (line) updateItemUnitPrice(line.lineKey, issue.new_price);
      }
    }
    setAcceptPriceUpdates(true);
    setError(null);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 pt-6">
      <div>
        <h1 className="text-2xl font-extrabold text-brand-ivory">إتمام الطلب</h1>
        <p className="mt-1 text-sm text-brand-muted">
          لا يلزم إنشاء حساب. أدخل بياناتك ليُحفظ طلبك رسمياً ثم أرسله عبر واتساب.
        </p>
      </div>

      {noActiveWhatsApp && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
          تنبيه: لا يوجد رقم واتساب مفعّل حالياً في إعدادات المتجر. لن تتمكن من إرسال رسالة واتساب حتى يفعّل المدير رقماً.
        </div>
      )}

      {error && (
        <div
          role="alert"
          data-testid="checkout-error"
          className="space-y-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-bold text-rose-800"
        >
          <div>{error}</div>
          {fallbackWhatsAppReady && bootstrap && bootstrap.whatsappContacts.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {bootstrap.whatsappContacts.map((wa, idx) => {
                const chosenPm =
                  activePaymentMethods.find((m) => m.id === paymentMethodId)?.label ??
                  'الدفع نقداً عند الاستلام';
                const msg = buildWhatsAppOrderMessage({
                  storeName: `متجر ${bootstrap.settings.store_identity.name_ar}`,
                  publicOrderNumber: `WA-${Date.now().toString().slice(-6)}`,
                  customerName: customerName.trim(),
                  customerPhone: customerPhone.trim(),
                  fulfillmentMethod,
                  deliveryZoneName: selectedZone?.name ?? null,
                  address: fulfillmentMethod === 'delivery' ? address.trim() : null,
                  paymentMethodLabel: chosenPm,
                  items: items.map((i) => ({
                    itemCode: i.itemCode,
                    productName: i.productNameAr,
                    variantName: i.variantName,
                    pricingMode: i.pricingMode ?? 'fixed',
                    weightGrams: i.weightGrams ?? null,
                    addons: i.addons.map((a) => ({
                      name: a.nameAr,
                      price: a.price,
                      quantity: a.quantity,
                    })),
                    quantity: i.quantity,
                    unitPrice: i.unitPrice,
                    lineTotal:
                      i.pricingMode === 'by_gram' || i.pricingMode === 'cashier_priced'
                        ? 0
                        : (i.unitPrice +
                            i.addons.reduce((s, a) => s + a.price * a.quantity, 0)) *
                          i.quantity,
                    notes: i.notes || null,
                  })),
                  subtotal: validation?.pricing?.subtotal ?? 0,
                  deliveryFee: validation?.pricing?.deliveryFee ?? 0,
                  discountTotal: validation?.pricing?.discountTotal ?? 0,
                  grandTotal: validation?.pricing?.grandTotal ?? 0,
                  currencyCode: currency.code,
                  currencyDecimals: currency.decimals,
                  customerNotes: customerNotes.trim() || null,
                });
                const url = buildWhatsAppClickToChatUrl(wa.phone_e164, msg);
                return (
                  <a
                    key={wa.id}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-700"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>إرسال الطلب عبر واتساب ({idx + 1}) — {wa.label}</span>
                  </a>
                );
              })}
            </div>
          )}
        </div>
      )}

      {validation?.requiresPriceConfirmation && !acceptPriceUpdates && (
        <div className="space-y-2 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          <div className="flex items-center gap-2 font-bold text-amber-800">
            <AlertTriangle className="h-5 w-5" />
            <span>تم تحديث أسعار بعض المنتجات</span>
          </div>
          <ul className="list-inside list-disc text-xs">
            {validation.issues
              .filter((i) => i.type === 'price_changed')
              .map((i, idx) => (
                <li key={idx}>{i.message}</li>
              ))}
          </ul>
          <button type="button" onClick={applyServerPrices} className="btn-gold py-2 text-xs">
            الموافقة على الأسعار المحدّثة
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-12" noValidate>
        <div className="space-y-6 lg:col-span-7">
          {/* Customer Info */}
          <section className="card-luxury space-y-4 p-5">
            <h2 className="text-base font-extrabold text-brand-gold">1. بيانات العميل</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="customer_name" className="mb-1.5 block text-xs font-bold text-brand-ivory">
                  الاسم الكامل *
                </label>
                <input
                  id="customer_name"
                  name="customer_name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="مثال: أحمد محمد"
                  className="input-luxury"
                />
              </div>

              <div>
                <label htmlFor="customer_phone" className="mb-1.5 block text-xs font-bold text-brand-ivory">
                  رقم الهاتف للتواصل *
                </label>
                <input
                  id="customer_phone"
                  name="customer_phone"
                  type="tel"
                  dir="ltr"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="77xxxxxxx"
                  className="input-luxury text-end"
                />
              </div>
            </div>
          </section>

          {/* Fulfillment Method */}
          <section className="card-luxury space-y-4 p-5">
            <h2 className="text-base font-extrabold text-brand-gold">2. طريقة الاستلام</h2>
            <div className="grid grid-cols-2 gap-3">
              {bootstrap?.settings.order_and_delivery.delivery_enabled && (
                <button
                  type="button"
                  data-testid="fulfillment-delivery"
                  onClick={() => setFulfillmentMethod('delivery')}
                  className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 p-4 text-sm font-bold transition-colors ${
                    fulfillmentMethod === 'delivery'
                      ? 'border-brand-gold bg-brand-surface text-brand-gold-dark'
                      : 'border-orange-100 bg-white text-brand-muted hover:text-brand-ivory'
                  }`}
                >
                  <Truck className="h-5 w-5" />
                  <span>توصيل</span>
                </button>
              )}

              {bootstrap?.settings.order_and_delivery.pickup_enabled && (
                <button
                  type="button"
                  data-testid="fulfillment-pickup"
                  onClick={() => setFulfillmentMethod('pickup')}
                  className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 p-4 text-sm font-bold transition-colors ${
                    fulfillmentMethod === 'pickup'
                      ? 'border-brand-gold bg-brand-surface text-brand-gold-dark'
                      : 'border-orange-100 bg-white text-brand-muted hover:text-brand-ivory'
                  }`}
                >
                  <Store className="h-5 w-5" />
                  <span>استلام من المحل (مجاناً)</span>
                </button>
              )}
            </div>

            {fulfillmentMethod === 'delivery' ? (
              <div className="space-y-4 pt-2">
                {bootstrap && bootstrap.deliveryZones.length > 0 ? (
                  <>
                    <div>
                      <label htmlFor="delivery_zone" className="mb-1.5 block text-xs font-bold text-brand-ivory">
                        منطقة التوصيل *
                      </label>
                      <select
                        id="delivery_zone"
                        value={deliveryZoneId}
                        onChange={(e) => setDeliveryZoneId(e.target.value)}
                        className="input-luxury"
                      >
                        <option value="">-- اختر منطقة التوصيل --</option>
                        {bootstrap.deliveryZones.map((zone) => (
                          <option key={zone.id} value={zone.id}>
                            {zone.name} — رسوم التوصيل: {formatCurrency(zone.fee, currency)} (قرابة{' '}
                            {zone.estimated_minutes} دقيقة)
                          </option>
                        ))}
                      </select>
                      {selectedZone && selectedZone.minimum_order > 0 && (
                        <p className="mt-1 text-xs text-brand-muted">
                          الحد الأدنى للتوصيل لهذه المنطقة:{' '}
                          {formatCurrency(selectedZone.minimum_order, currency)}
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="address" className="mb-1.5 block text-xs font-bold text-brand-ivory">
                        العنوان التفصيلي وعلامة مميزة *
                      </label>
                      <textarea
                        id="address"
                        rows={3}
                        required
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="الشارع، رقم العمارة أو المنزل، أقرب معلم معروف..."
                        className="input-luxury"
                      />
                    </div>
                  </>
                ) : (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs font-semibold text-amber-900">
                    لا توجد مناطق توصيل مفعّلة حالياً. يمكنك اختيار الاستلام من المحل بدون رسوم.
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-brand-gold/25 bg-brand-surface p-3.5 text-xs leading-relaxed text-brand-muted">
                <strong className="text-brand-ivory">موقع الاستلام:</strong>{' '}
                {bootstrap?.settings.location_and_contact.address}
                <div className="mt-1">{bootstrap?.settings.order_and_delivery.pickup_instructions}</div>
              </div>
            )}
          </section>

          {/* Payment Method & Notes */}
          <section className="card-luxury space-y-4 p-5">
            <h2 className="text-base font-extrabold text-brand-gold">3. وسيلة الدفع والملاحظات</h2>
            <p className="text-xs text-brand-muted">
              لا يوجد دفع إلكتروني عبر الموقع؛ يتم السداد مباشرة وفق الوسيلة المختارة أدناه.
            </p>
            <div className="space-y-2">
              {activePaymentMethods.map((pm) => (
                <label
                  key={pm.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition-colors ${
                    paymentMethodId === pm.id
                      ? 'border-brand-gold bg-brand-surface'
                      : 'border-orange-100 bg-white'
                  }`}
                >
                  <input
                    type="radio"
                    name="payment_method"
                    value={pm.id}
                    checked={paymentMethodId === pm.id}
                    onChange={() => setPaymentMethodId(pm.id)}
                    className="mt-1 h-4 w-4 accent-brand-gold"
                  />
                  <div>
                    <div className="text-sm font-bold text-brand-ivory">{pm.label}</div>
                    {pm.instructions && (
                      <div className="mt-0.5 text-xs text-brand-muted">{pm.instructions}</div>
                    )}
                  </div>
                </label>
              ))}
            </div>

            <div>
              <label htmlFor="customer_notes" className="mb-1.5 block text-xs font-bold text-brand-ivory">
                ملاحظات عامة للطلب (اختياري)
              </label>
              <textarea
                id="customer_notes"
                rows={2}
                value={customerNotes}
                onChange={(e) => setCustomerNotes(e.target.value)}
                placeholder="أي تعليمات إضافية للمحل أو المندوب..."
                className="input-luxury"
              />
            </div>

            <div className="flex items-start gap-2 rounded-xl border border-orange-200/80 bg-brand-surface p-3 text-xs text-brand-muted">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" />
              <span>
                {bootstrap?.settings.content_pages.checkout_privacy_notice}{' '}
                <Link href="/policies" className="text-brand-gold underline">
                  سياسة الخصوصية
                </Link>
              </span>
            </div>
          </section>
        </div>

        {/* Order Review Summary */}
        <aside className="card-luxury h-fit space-y-4 p-5 lg:col-span-5">
          <h2 className="text-base font-extrabold text-brand-ivory">مراجعة الطلب</h2>

          <div className="max-h-72 space-y-2.5 overflow-y-auto pe-1">
            {items.map((item) => {
              const isByGram = item.pricingMode === 'by_gram';
              const isCashierPriced = item.pricingMode === 'cashier_priced';
              return (
                <div
                  key={item.lineKey}
                  className="flex items-start justify-between gap-2 border-b border-orange-100 pb-2.5 text-xs"
                >
                  <div>
                    <div className="font-bold text-brand-ivory">
                      {item.productNameAr}
                      {isByGram ? ` — ${item.weightGrams ?? 500} جرام` : ` × ${item.quantity}`}
                    </div>
                    {item.variantName && (
                      <div className="text-brand-gold">الحجم: {item.variantName}</div>
                    )}
                    {item.addons.length > 0 && (
                      <div className="text-brand-muted">
                        إضافات: {item.addons.map((a) => a.nameAr).join('، ')}
                      </div>
                    )}
                  </div>
                  <span className="shrink-0 font-bold text-brand-ivory">
                    {isByGram || isCashierPriced ? (
                      <span className="text-amber-800">عند الكاشير</span>
                    ) : (
                      formatCurrency(
                        (item.unitPrice + item.addons.reduce((s, a) => s + a.price * a.quantity, 0)) *
                          item.quantity,
                        currency
                      )
                    )}
                  </span>
                </div>
              );
            })}
          </div>

          {validation?.pricing && (
            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-brand-muted">
                <span>المجموع الفرعي</span>
                <span>{formatCurrency(validation.pricing.subtotal, currency)}</span>
              </div>
              {validation.pricing.discountTotal > 0 && (
                <div className="flex justify-between font-bold text-emerald-700">
                  <span>الخصم</span>
                  <span>- {formatCurrency(validation.pricing.discountTotal, currency)}</span>
                </div>
              )}
              <div className="flex justify-between text-brand-muted">
                <span>رسوم التوصيل</span>
                <span>
                  {fulfillmentMethod === 'pickup'
                    ? '0 (استلام من المحل)'
                    : validation.pricing.freeDeliveryApplied
                    ? 'مجاني (تم استيفاء الحد)'
                    : formatCurrency(validation.pricing.deliveryFee, currency)}
                </span>
              </div>
              <div className="flex justify-between border-t border-orange-100 pt-3 text-lg font-extrabold text-brand-gold-dark">
                <span>الإجمالي النهائي</span>
                <span data-testid="checkout-grand-total">
                  {formatCurrency(validation.pricing.grandTotal, currency)}
                </span>
              </div>
              {validation.pricing.hasCashierPricedItems && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-bold leading-relaxed text-amber-900">
                  يحتوي الطلب على أصناف بالجرام/الوزن يُحتسب سعرها من الكاشير عند السداد.
                </div>
              )}
            </div>
          )}

          {validation?.minimumOrderError && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
              {validation.minimumOrderError}
            </div>
          )}

          <button
            type="submit"
            disabled={
              submitting ||
              Boolean(validation?.hasUnavailableItems) ||
              Boolean(validation?.minimumOrderError)
            }
            data-testid="submit-order-btn"
            className="btn-gold w-full justify-center py-3.5 text-base"
          >
            <CheckCircle2 className="h-5 w-5" />
            <span>{submitting ? 'جاري تسجيل الطلب...' : 'تأكيد وحفظ الطلب'}</span>
          </button>
        </aside>
      </form>
    </div>
  );
}
