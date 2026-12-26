'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowLeft, Minus, Plus, RefreshCw, ShoppingBag, Trash2 } from 'lucide-react';
import { useCart } from '@/components/shared/CartProvider';
import { apiFetch } from '@/lib/client/api';
import { formatCurrency } from '@/lib/utils/arabic';
import { type CartValidationResult } from '@/services/orders.service';

export default function CartPage() {
  const {
    items,
    hydrated,
    updateQuantity,
    updateWeightGrams,
    removeItem,
    updateItemUnitPrice,
    estimatedSubtotal,
    hasCashierPricedItems,
    notify,
  } = useCart();

  const [validation, setValidation] = useState<CartValidationResult | null>(null);
  const [validating, setValidating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runServerValidation = async () => {
    if (items.length === 0) {
      setValidation(null);
      return;
    }
    setValidating(true);
    setError(null);
    try {
      const res = await apiFetch<CartValidationResult>('/api/cart/validate', {
        method: 'POST',
        skipCsrf: true,
        body: JSON.stringify({
          fulfillment_method: 'pickup',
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
      });
      setValidation(res);
    } catch {
      setError('تعذر الاتصال بالخادم للتحقق من أحدث الأسعار. محفوظة سلتك ولن تُفقد.');
    } finally {
      setValidating(false);
    }
  };

  useEffect(() => {
    if (!hydrated) return;
    runServerValidation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, items]);

  const currency = validation?.currency ?? { code: 'YER', symbol: 'ر.ي', decimals: 0 };

  const acceptUpdatedPrices = () => {
    if (!validation) return;
    for (const issue of validation.issues) {
      if (issue.type === 'price_changed' && issue.new_price !== undefined) {
        const line = items[issue.index];
        if (line) {
          updateItemUnitPrice(line.lineKey, issue.new_price);
        }
      }
    }
    notify('تم تحديث السلة بالأسعار المعتمدة الجديدة.');
  };

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-brand-muted">
        جاري تحميل السلة...
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 text-center">
        <div className="card-luxury p-10">
          <ShoppingBag className="mx-auto h-12 w-12 text-brand-gold/60" />
          <h1 className="mt-4 text-xl font-extrabold text-brand-ivory">سلة المشتريات فارغة</h1>
          <p className="mt-2 text-sm text-brand-muted">
            تصفح قائمة عصائر الأمير وأضف أصنافك المفضلة لتكوين طلبك.
          </p>
          <Link href="/menu" className="btn-gold mt-6">
            تصفح القائمة
          </Link>
        </div>
      </div>
    );
  }

  const subtotalDisplay = validation?.pricing?.subtotal ?? estimatedSubtotal;
  const discountDisplay = validation?.pricing?.discountTotal ?? 0;
  const estimatedTotalDisplay = Math.max(0, subtotalDisplay - discountDisplay);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-brand-ivory">سلة المشتريات</h1>
        <button
          type="button"
          onClick={runServerValidation}
          disabled={validating}
          className="btn-ghost text-xs"
        >
          <RefreshCw className={`h-4 w-4 ${validating ? 'animate-spin' : ''}`} />
          <span>تحديث الأسعار والتوفر</span>
        </button>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-800">
          {error}
        </div>
      )}

      {validation && validation.issues.length > 0 && (
        <div className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          <div className="flex items-center gap-2 font-bold text-amber-800">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <span>تنبيهات من الخادم بخصوص السلة:</span>
          </div>
          <ul className="list-inside list-disc space-y-1 text-xs">
            {validation.issues.map((issue, i) => (
              <li key={i}>{issue.message}</li>
            ))}
          </ul>
          {validation.requiresPriceConfirmation && (
            <button
              type="button"
              onClick={acceptUpdatedPrices}
              className="btn-gold py-2 text-xs"
            >
              أوافق على تحديث الأسعار الجديدة
            </button>
          )}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-8">
          {items.map((item) => {
            const isByGram = item.pricingMode === 'by_gram';
            const isCashierPriced = item.pricingMode === 'cashier_priced';
            const addonsSum = item.addons.reduce((s, a) => s + a.price * a.quantity, 0);
            const lineEst = (isByGram || isCashierPriced ? 0 : item.unitPrice + addonsSum) * item.quantity;

            return (
              <div
                key={item.lineKey}
                data-testid={`cart-item-${item.productSlug}`}
                className="card-luxury flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/product/${encodeURIComponent(item.productSlug)}`}
                      className="text-base font-bold text-brand-ivory hover:text-brand-gold"
                    >
                      {item.productNameAr}
                    </Link>
                    {item.itemCode && (
                      <span
                        dir="ltr"
                        className="rounded-full border border-orange-200 bg-brand-surface px-2 py-0.5 font-mono text-[11px] font-bold text-brand-muted"
                      >
                        #{item.itemCode}
                      </span>
                    )}
                  </div>
                  {isByGram ? (
                    <div className="space-y-1">
                      <div className="text-xs font-extrabold text-emerald-700">
                        الوزن المطلوب: {item.weightGrams ?? 500} جرام
                      </div>
                      <div className="inline-block rounded-lg border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                        يُحتسب السعر عند الكاشير عند السداد
                      </div>
                    </div>
                  ) : isCashierPriced ? (
                    <div className="inline-block rounded-lg border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                      يُحتسب السعر عند الكاشير عند السداد
                    </div>
                  ) : (
                    <>
                      <div className="text-xs text-brand-muted">
                        سعر الوحدة: {formatCurrency(item.unitPrice, currency)} × {item.quantity}
                      </div>
                      {item.variantName && (
                        <div className="text-xs text-brand-gold">الحجم: {item.variantName}</div>
                      )}
                      {item.addons.length > 0 && (
                        <div className="text-xs text-brand-muted">
                          الإضافات:{' '}
                          {item.addons
                            .map((a) => `${a.nameAr} (+${formatCurrency(a.price, currency)})`)
                            .join('، ')}
                        </div>
                      )}
                      <div className="pt-1 text-sm font-extrabold text-brand-gold">
                        {formatCurrency(lineEst, currency)}
                      </div>
                    </>
                  )}
                  {item.notes && (
                    <div className="text-xs text-brand-muted">ملاحظة: {item.notes}</div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  {isByGram ? (
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-brand-surface p-1">
                      <button
                        type="button"
                        aria-label="تقليل الجرام"
                        onClick={() =>
                          updateWeightGrams(item.lineKey, Math.max(50, (item.weightGrams ?? 500) - 50))
                        }
                        className="rounded-full p-1.5 hover:bg-white"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="min-w-16 text-center font-mono text-xs font-extrabold">
                        {item.weightGrams ?? 500} جم
                      </span>
                      <button
                        type="button"
                        aria-label="زيادة الجرام"
                        onClick={() =>
                          updateWeightGrams(item.lineKey, (item.weightGrams ?? 500) + 50)
                        }
                        className="rounded-full p-1.5 hover:bg-white"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-brand-surface p-1">
                      <button
                        type="button"
                        aria-label="تقليل الكمية"
                        onClick={() => updateQuantity(item.lineKey, item.quantity - 1)}
                        className="rounded-full p-1.5 hover:bg-white"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="min-w-6 text-center text-sm font-bold">{item.quantity}</span>
                      <button
                        type="button"
                        aria-label="زيادة الكمية"
                        onClick={() => updateQuantity(item.lineKey, item.quantity + 1)}
                        className="rounded-full p-1.5 hover:bg-white"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    aria-label="حذف من السلة"
                    onClick={() => removeItem(item.lineKey)}
                    className="rounded-xl border border-rose-200 bg-rose-50 p-2 text-rose-600 hover:bg-rose-100"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <aside className="card-luxury h-fit space-y-4 p-5 lg:col-span-4">
          <h2 className="text-base font-extrabold text-brand-ivory">ملخص السلة</h2>

          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-brand-muted">
              <span>المجموع الفرعي</span>
              <span data-testid="cart-subtotal">{formatCurrency(subtotalDisplay, currency)}</span>
            </div>
            {discountDisplay > 0 && (
              <div className="flex justify-between font-bold text-emerald-700">
                <span>خصم العروض النشطة</span>
                <span>- {formatCurrency(discountDisplay, currency)}</span>
              </div>
            )}
            <div className="flex justify-between text-xs text-brand-muted">
              <span>الرسوم / الضرائب الإضافية</span>
              <span>0 (لا تُضاف رسوم غير معتمدة)</span>
            </div>
            <div className="flex justify-between text-xs text-brand-muted">
              <span>رسوم التوصيل</span>
              <span>تُحسب في الخطوة التالية حسب المنطقة</span>
            </div>
            <div className="flex justify-between border-t border-orange-100 pt-3 text-base font-extrabold text-brand-gold-dark">
              <span>الإجمالي التقديري</span>
              <span data-testid="cart-total">{formatCurrency(estimatedTotalDisplay, currency)}</span>
            </div>
            {hasCashierPricedItems && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-bold leading-relaxed text-amber-900">
                ملاحظة: يحتوي الطلب على أصناف بالجرام/الوزن يُحتسب سعرها من الكاشير لاحقاً عند السداد.
              </div>
            )}
          </div>

          {validation?.hasUnavailableItems ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
              يرجى إزالة المنتجات غير المتوفرة قبل الانتقال لإتمام الطلب.
            </div>
          ) : (
            <Link
              href="/checkout"
              data-testid="proceed-to-checkout"
              className="btn-gold w-full justify-center py-3.5"
            >
              <span>المتابعة لإتمام الطلب</span>
              <ArrowLeft className="h-4 w-4" />
            </Link>
          )}
        </aside>
      </div>
    </div>
  );
}
