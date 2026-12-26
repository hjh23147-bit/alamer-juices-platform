'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Crown, Minus, Plus, Scale, Sparkles, Tag } from 'lucide-react';
import { type ProductRecord } from '@/services/catalog.service';
import { formatCurrency } from '@/lib/utils/arabic';
import { useCart } from '@/components/shared/CartProvider';

interface ProductCardProps {
  product: ProductRecord;
  currency: { code: string; symbol: string; decimals: number };
}

const GRAM_PRESETS = [250, 500, 1000];

export function ProductCard({ product, currency }: ProductCardProps) {
  const { addItem } = useCart();
  const minQty = product.min_quantity || 1;
  const maxQty = product.max_quantity || 50;
  const pricingMode = product.pricing_mode ?? 'fixed';
  const isByGram = pricingMode === 'by_gram';
  const isCashierPriced = pricingMode === 'cashier_priced';

  const [qty, setQty] = useState<number>(minQty);
  const [grams, setGrams] = useState<number>(500);

  const availVariants = product.variants.filter((v) => v.is_available);
  const hasVariants = !isByGram && !isCashierPriced && availVariants.length > 0;
  const hasAddons = product.addons.length > 0;
  const displayPrice = hasVariants
    ? Math.min(...availVariants.map((v) => v.price))
    : product.base_price ?? 0;

  const isAvailable = product.availability_status === 'available';
  const primaryImage = product.image_urls[0];

  const handleQuickAdd = () => {
    if (!isAvailable) return;
    if (isByGram) {
      const safeGrams = Math.min(50000, Math.max(50, Math.round(grams) || 500));
      addItem({
        productId: product.id,
        productSlug: product.slug,
        itemCode: product.item_code,
        productNameAr: product.name_ar,
        pricingMode: 'by_gram',
        weightGrams: safeGrams,
        imageUrl: primaryImage?.thumbUrl || primaryImage?.url || null,
        variantId: null,
        variantName: null,
        unitPrice: 0,
        quantity: 1,
        minQuantity: 1,
        maxQuantity: maxQty,
        addons: [],
        notes: '',
      });
      return;
    }

    if (isCashierPriced) {
      addItem({
        productId: product.id,
        productSlug: product.slug,
        itemCode: product.item_code,
        productNameAr: product.name_ar,
        pricingMode: 'cashier_priced',
        weightGrams: null,
        imageUrl: primaryImage?.thumbUrl || primaryImage?.url || null,
        variantId: null,
        variantName: null,
        unitPrice: 0,
        quantity: qty,
        minQuantity: minQty,
        maxQuantity: maxQty,
        addons: [],
        notes: '',
      });
      setQty(minQty);
      return;
    }

    if (product.base_price === null) return;
    addItem({
      productId: product.id,
      productSlug: product.slug,
      itemCode: product.item_code,
      productNameAr: product.name_ar,
      pricingMode: 'fixed',
      weightGrams: null,
      imageUrl: primaryImage?.thumbUrl || primaryImage?.url || null,
      variantId: null,
      variantName: null,
      unitPrice: product.base_price,
      quantity: qty,
      minQuantity: minQty,
      maxQuantity: maxQty,
      addons: [],
      notes: '',
    });
    setQty(minQty);
  };

  return (
    <article
      data-testid={`product-card-${product.slug}`}
      data-item-code={product.item_code ?? ''}
      data-pricing-mode={pricingMode}
      className="card-luxury group flex flex-col overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:border-brand-gold/50 hover:shadow-gold"
    >
      <Link
        href={`/product/${encodeURIComponent(product.slug)}`}
        className="relative block aspect-[4/3] overflow-hidden bg-gradient-to-br from-brand-surface to-orange-50"
      >
        {primaryImage ? (
          <img
            src={primaryImage.thumbUrl || primaryImage.url}
            alt={primaryImage.alt || product.name_ar}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-brand-gold shadow-sm">
              {isByGram ? <Scale className="h-8 w-8" /> : <Crown className="h-8 w-8" />}
            </div>
            <span className="text-[11px] font-bold text-brand-muted">
              {isByGram ? 'بالجرام — وزن حسب الطلب' : 'عصائر الأمير'}
            </span>
          </div>
        )}

        {product.item_code && (
          <span
            dir="ltr"
            data-testid={`product-code-${product.item_code}`}
            className="absolute left-2.5 top-2.5 rounded-full border border-orange-200 bg-white/95 px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-brand-ivory shadow-sm"
          >
            #{product.item_code}
          </span>
        )}

        <div className="absolute right-2.5 top-2.5 flex flex-wrap gap-1.5">
          {isByGram && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-extrabold text-white shadow">
              <Scale className="h-3 w-3" />
              بالجرام
            </span>
          )}
          {product.promo_badge && (
            <span className="inline-flex items-center gap-1 rounded-full bg-brand-gold px-2.5 py-0.5 text-[11px] font-extrabold text-white shadow">
              <Sparkles className="h-3 w-3" />
              {product.promo_badge}
            </span>
          )}
          {product.active_offer && !isByGram && !isCashierPriced && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-extrabold text-white shadow">
              <Tag className="h-3 w-3" />
              {product.active_offer.title}
            </span>
          )}
        </div>

        {!isAvailable && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/75 backdrop-blur-[1px]">
            <span className="rounded-full border border-rose-300 bg-rose-50 px-3.5 py-1 text-xs font-extrabold text-rose-700 shadow-sm">
              غير متوفر حالياً
            </span>
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2">
          {product.category_name_ar && (
            <span className="truncate text-[11px] font-bold text-brand-gold">
              {product.category_name_ar}
            </span>
          )}
          {product.item_code && (
            <span dir="ltr" className="shrink-0 font-mono text-[11px] font-bold text-brand-muted">
              رقم {product.item_code}
            </span>
          )}
        </div>
        <Link href={`/product/${encodeURIComponent(product.slug)}`}>
          <h3 className="mt-1 line-clamp-2 text-base font-extrabold text-brand-ivory group-hover:text-brand-gold-dark">
            {product.name_ar}
          </h3>
        </Link>

        <div className="mt-auto space-y-2.5 pt-3">
          {isByGram ? (
            <>
              <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-2.5 py-1.5 text-[11px] font-bold text-amber-900">
                يُحدد الوزن بالجرام — السعر يُحتسب عند الكاشير عند السداد
              </div>

              {isAvailable && (
                <div className="space-y-2">
                  <div className="grid grid-cols-3 gap-1">
                    {GRAM_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setGrams(preset)}
                        className={`rounded-lg border px-1.5 py-1 text-[11px] font-extrabold transition-colors ${
                          grams === preset
                            ? 'border-brand-gold bg-brand-gold text-white'
                            : 'border-orange-200 bg-brand-surface text-brand-ivory hover:border-brand-gold'
                        }`}
                      >
                        {preset === 1000 ? '1 كيلو' : `${preset} جم`}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center justify-between gap-1 rounded-full border border-orange-200 bg-brand-surface p-0.5">
                    <button
                      type="button"
                      aria-label="تقليل الجرام"
                      onClick={() => setGrams((g) => Math.max(50, g - 50))}
                      className="rounded-full p-1 text-brand-ivory hover:bg-white"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min={50}
                        max={50000}
                        step={50}
                        aria-label="الوزن بالجرام"
                        data-testid={`gram-input-${product.item_code ?? product.slug}`}
                        value={grams}
                        onChange={(e) => setGrams(Math.max(50, Number(e.target.value) || 50))}
                        className="w-16 bg-transparent text-center font-mono text-xs font-extrabold text-brand-ivory outline-none"
                      />
                      <span className="text-[11px] font-bold text-brand-muted">جم</span>
                    </div>
                    <button
                      type="button"
                      aria-label="زيادة الجرام"
                      onClick={() => setGrams((g) => Math.min(50000, g + 50))}
                      className="rounded-full p-1 text-brand-ivory hover:bg-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : isCashierPriced ? (
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-extrabold text-amber-900">
                السعر عند الكاشير عند السداد
              </span>
              {isAvailable && (
                <div className="inline-flex items-center gap-1 rounded-full border border-orange-200 bg-brand-surface p-0.5">
                  <button
                    type="button"
                    aria-label="تقليل الكمية"
                    onClick={() => setQty((q) => Math.max(minQty, q - 1))}
                    className="rounded-full p-1 text-brand-ivory hover:bg-white"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="min-w-5 text-center text-xs font-extrabold text-brand-ivory">
                    {qty}
                  </span>
                  <button
                    type="button"
                    aria-label="زيادة الكمية"
                    onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                    className="rounded-full p-1 text-brand-ivory hover:bg-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <div>
                {hasVariants && (
                  <span className="block text-[10px] font-semibold text-brand-muted">يبدأ من</span>
                )}
                <span className="text-base font-extrabold text-brand-gold-dark">
                  {formatCurrency(displayPrice, currency)}
                </span>
              </div>

              {isAvailable && !hasVariants && !hasAddons && (
                <div className="inline-flex items-center gap-1 rounded-full border border-orange-200 bg-brand-surface p-0.5">
                  <button
                    type="button"
                    aria-label="تقليل الكمية"
                    onClick={() => setQty((q) => Math.max(minQty, q - 1))}
                    className="rounded-full p-1 text-brand-ivory hover:bg-white"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="min-w-5 text-center text-xs font-extrabold text-brand-ivory">
                    {qty}
                  </span>
                  <button
                    type="button"
                    aria-label="زيادة الكمية"
                    onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                    className="rounded-full p-1 text-brand-ivory hover:bg-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}

          {!isAvailable ? (
            <span className="block w-full rounded-full border border-orange-200 bg-brand-surface px-3 py-2 text-center text-xs font-bold text-brand-muted">
              نفذت الكمية
            </span>
          ) : hasVariants || hasAddons ? (
            <Link
              href={`/product/${encodeURIComponent(product.slug)}`}
              className="btn-outline-gold w-full justify-center px-4 py-2 text-xs"
            >
              اختر الخيارات
            </Link>
          ) : (
            <button
              type="button"
              data-testid={`quick-add-${product.item_code ?? product.slug}`}
              onClick={handleQuickAdd}
              className="btn-gold w-full justify-center px-4 py-2 text-xs"
            >
              <Plus className="h-4 w-4" />
              <span>{isByGram ? `أضف للسلة (${grams} جم)` : 'أضف للسلة'}</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
