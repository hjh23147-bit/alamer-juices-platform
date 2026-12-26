'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Crown, Minus, Plus, Scale, ShoppingBag, Tag } from 'lucide-react';
import { type ProductRecord } from '@/services/catalog.service';
import { formatCurrency } from '@/lib/utils/arabic';
import { useCart } from '@/components/shared/CartProvider';

interface ProductDetailClientProps {
  product: ProductRecord;
  currency: { code: string; symbol: string; decimals: number };
}

export function ProductDetailClient({ product, currency }: ProductDetailClientProps) {
  const { addItem } = useCart();
  const pricingMode = product.pricing_mode ?? 'fixed';
  const isByGram = pricingMode === 'by_gram';
  const isCashierPriced = pricingMode === 'cashier_priced';
  const availableVariants =
    isByGram || isCashierPriced ? [] : product.variants.filter((v) => v.is_available);

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    availableVariants[0]?.id ?? null
  );
  const [selectedAddons, setSelectedAddons] = useState<Record<string, number>>({});
  const [quantity, setQuantity] = useState(product.min_quantity || 1);
  const [weightGrams, setWeightGrams] = useState(500);
  const [notes, setNotes] = useState('');

  const selectedVariant = availableVariants.find((v) => v.id === selectedVariantId) ?? null;
  const unitPrice =
    isByGram || isCashierPriced ? 0 : selectedVariant ? selectedVariant.price : product.base_price ?? 0;

  const toggleAddon = (addonId: string, maxSelect: number) => {
    setSelectedAddons((prev) => {
      const current = prev[addonId] ?? 0;
      if (current > 0) {
        const next = { ...prev };
        delete next[addonId];
        return next;
      }
      return { ...prev, [addonId]: Math.min(maxSelect, 1) };
    });
  };

  const changeAddonQty = (addonId: string, delta: number, maxSelect: number) => {
    setSelectedAddons((prev) => {
      const nextQty = (prev[addonId] ?? 0) + delta;
      if (nextQty <= 0) {
        const next = { ...prev };
        delete next[addonId];
        return next;
      }
      return { ...prev, [addonId]: Math.min(maxSelect, nextQty) };
    });
  };

  const estimatedTotal = useMemo(() => {
    const unitMinor = Math.round(unitPrice * 100);
    let addonsMinor = 0;
    for (const addon of product.addons) {
      const qty = selectedAddons[addon.id] ?? 0;
      if (qty > 0) {
        addonsMinor += Math.round(addon.price * 100) * qty;
      }
    }
    return ((unitMinor + addonsMinor) * quantity) / 100;
  }, [unitPrice, product.addons, selectedAddons, quantity]);

  const isAvailable =
    product.availability_status === 'available' &&
    (isByGram ||
      isCashierPriced ||
      availableVariants.length > 0 ||
      (product.base_price !== null && product.base_price >= 0));

  const handleAddToCart = () => {
    if (!isAvailable) return;
    const chosenAddons = product.addons
      .filter((a) => (selectedAddons[a.id] ?? 0) > 0)
      .map((a) => ({
        addonId: a.id,
        nameAr: a.name_ar,
        price: a.price,
        quantity: selectedAddons[a.id] ?? 1,
      }));

    addItem({
      productId: product.id,
      productSlug: product.slug,
      itemCode: product.item_code,
      productNameAr: product.name_ar,
      pricingMode,
      weightGrams: isByGram ? Math.min(50000, Math.max(50, Math.round(weightGrams) || 500)) : null,
      imageUrl: product.image_urls[0]?.thumbUrl || product.image_urls[0]?.url || null,
      variantId: selectedVariant?.id ?? null,
      variantName: selectedVariant?.name ?? null,
      unitPrice,
      quantity: isByGram ? 1 : quantity,
      minQuantity: product.min_quantity || 1,
      maxQuantity: product.max_quantity || 50,
      addons: chosenAddons,
      notes: notes.trim(),
    });
  };

  const activeImage = product.image_urls[activeImageIdx];

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 pt-6">
      <div className="flex items-center gap-2 text-xs text-brand-muted">
        <Link href="/menu" className="inline-flex items-center gap-1 font-bold text-brand-gold hover:underline">
          <ArrowRight className="h-4 w-4" />
          <span>القائمة</span>
        </Link>
        {product.category_slug && product.category_name_ar && (
          <>
            <span>/</span>
            <Link
              href={`/category/${encodeURIComponent(product.category_slug)}`}
              className="hover:text-brand-ivory"
            >
              {product.category_name_ar}
            </Link>
          </>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Images */}
        <div className="space-y-3 lg:col-span-5">
          <div className="card-luxury aspect-square overflow-hidden bg-brand-surface">
            {activeImage ? (
              <img
                src={activeImage.url}
                alt={activeImage.alt || product.name_ar}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-8 text-center">
                <Crown className="h-16 w-16 text-brand-gold/50" />
                <span className="text-xs text-brand-muted">عصائر الأمير</span>
              </div>
            )}
          </div>

          {product.image_urls.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {product.image_urls.map((img, idx) => (
                <button
                  key={`${img.url}-${idx}`}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 ${
                    idx === activeImageIdx ? 'border-brand-gold' : 'border-orange-100'
                  }`}
                >
                  <img
                    src={img.thumbUrl || img.url}
                    alt={img.alt || product.name_ar}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details & Configuration */}
        <div className="card-luxury space-y-6 p-5 sm:p-7 lg:col-span-7">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              {product.item_code && (
                <span
                  dir="ltr"
                  className="rounded-full border border-orange-200 bg-brand-surface px-3 py-0.5 font-mono text-xs font-extrabold text-brand-ivory"
                >
                  #{product.item_code}
                </span>
              )}
              {product.promo_badge && (
                <span className="rounded-full bg-brand-gold px-3 py-0.5 text-xs font-extrabold text-white">
                  {product.promo_badge}
                </span>
              )}
              {product.active_offer && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-0.5 text-xs font-bold text-emerald-700">
                  <Tag className="h-3.5 w-3.5" />
                  {product.active_offer.title}
                </span>
              )}
              <span
                className={`rounded-full border px-3 py-0.5 text-xs font-bold ${
                  isAvailable
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-rose-200 bg-rose-50 text-rose-700'
                }`}
              >
                {isAvailable ? 'متوفر للطلب' : 'غير متوفر حالياً'}
              </span>
            </div>

            <h1 className="text-2xl font-extrabold text-brand-ivory sm:text-3xl">
              {product.name_ar}
            </h1>
            {product.description && (
              <p className="text-sm leading-relaxed text-brand-muted">{product.description}</p>
            )}
            {isByGram || isCashierPriced ? (
              <div className="mt-2 inline-flex items-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-extrabold text-amber-900">
                <Scale className="h-4 w-4 text-amber-700" />
                <span>
                  {isByGram
                    ? 'يُباع بالجرام — يُحتسب السعر عند الكاشير عند السداد'
                    : 'يُحتسب السعر عند الكاشير عند السداد'}
                </span>
              </div>
            ) : (
              <div className="pt-1 text-2xl font-extrabold text-brand-gold">
                {formatCurrency(unitPrice, currency)}
              </div>
            )}
          </div>

          {isByGram && (
            <div className="space-y-3 rounded-2xl border border-orange-200 bg-brand-surface/70 p-4">
              <div className="text-sm font-extrabold text-brand-ivory">حدد الوزن المطلوب بالجرام</div>
              <div className="flex flex-wrap gap-2">
                {[250, 500, 750, 1000, 1500, 2000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setWeightGrams(preset)}
                    className={`rounded-xl border px-3.5 py-2 text-xs font-extrabold transition-colors ${
                      weightGrams === preset
                        ? 'border-brand-gold bg-brand-gold text-white'
                        : 'border-orange-200 bg-white text-brand-ivory hover:border-brand-gold'
                    }`}
                  >
                    {preset >= 1000 ? `${preset / 1000} كيلو (${preset} جم)` : `${preset} جرام`}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setWeightGrams((g) => Math.max(50, g - 50))}
                  className="rounded-xl border border-orange-200 bg-white p-2.5 hover:bg-orange-50"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <input
                  type="number"
                  min={50}
                  max={50000}
                  step={50}
                  value={weightGrams}
                  onChange={(e) => setWeightGrams(Math.max(50, Number(e.target.value) || 50))}
                  className="input-luxury w-32 text-center font-mono text-base font-extrabold"
                />
                <span className="text-sm font-bold text-brand-muted">جرام</span>
                <button
                  type="button"
                  onClick={() => setWeightGrams((g) => Math.min(50000, g + 50))}
                  className="rounded-xl border border-orange-200 bg-white p-2.5 hover:bg-orange-50"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* Variants / Sizes */}
          {availableVariants.length > 0 && (
            <div className="space-y-2.5">
              <h2 className="text-sm font-bold text-brand-ivory">اختر الحجم / الحصة</h2>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {availableVariants.map((variant) => {
                  const selected = variant.id === selectedVariant?.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      data-testid={`variant-option-${variant.name}`}
                      onClick={() => setSelectedVariantId(variant.id)}
                      className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-sm font-bold transition-colors ${
                        selected
                          ? 'border-brand-gold bg-brand-surface text-brand-gold-dark shadow-sm'
                          : 'border-orange-200/80 bg-white text-brand-ivory hover:border-brand-gold/50'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        {selected && <Check className="h-4 w-4" />}
                        {variant.name}
                      </span>
                      <span>{formatCurrency(variant.price, currency)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Optional Addons */}
          {product.addons.length > 0 && (
            <div className="space-y-2.5">
              <h2 className="text-sm font-bold text-brand-ivory">إضافات اختيارية</h2>
              <div className="space-y-2">
                {product.addons.map((addon) => {
                  const qty = selectedAddons[addon.id] ?? 0;
                  const maxSel = addon.max_select ?? 1;
                  return (
                    <div
                      key={addon.id}
                      className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 transition-colors ${
                        qty > 0
                          ? 'border-brand-gold bg-brand-surface'
                          : 'border-orange-200/80 bg-white'
                      }`}
                    >
                      <label className="flex flex-1 cursor-pointer items-center gap-3 text-sm font-semibold text-brand-ivory">
                        <input
                          type="checkbox"
                          data-testid={`addon-checkbox-${addon.name_ar}`}
                          checked={qty > 0}
                          onChange={() => toggleAddon(addon.id, maxSel)}
                          className="h-4 w-4 accent-brand-gold"
                        />
                        <span>{addon.name_ar}</span>
                      </label>
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-bold text-brand-gold">
                          + {formatCurrency(addon.price, currency)}
                        </span>
                        {qty > 0 && maxSel > 1 && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label="تقليل الإضافة"
                              onClick={() => changeAddonQty(addon.id, -1, maxSel)}
                              className="rounded-lg border border-orange-200 p-1 hover:bg-orange-100"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-5 text-center text-xs font-bold">{qty}</span>
                            <button
                              type="button"
                              aria-label="زيادة الإضافة"
                              onClick={() => changeAddonQty(addon.id, 1, maxSel)}
                              className="rounded-lg border border-orange-200 p-1 hover:bg-orange-100"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Special Notes */}
          <div className="space-y-1.5">
            <label htmlFor="product-notes" className="block text-sm font-bold text-brand-ivory">
              ملاحظات خاصة للمنتج (اختياري)
            </label>
            <input
              id="product-notes"
              type="text"
              maxLength={250}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: بدون سكر، ثلج خفيف..."
              className="input-luxury"
            />
          </div>

          {/* Quantity & Add to Cart */}
          <div className="flex flex-col gap-3 border-t border-orange-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
            {!isByGram && (
              <div className="flex items-center gap-3">
                <span className="text-sm font-bold text-brand-muted">الكمية:</span>
                <div className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-brand-surface p-1">
                  <button
                    type="button"
                    aria-label="تقليل الكمية"
                    data-testid="qty-decrease"
                    onClick={() => setQuantity((q) => Math.max(product.min_quantity || 1, q - 1))}
                    className="rounded-full p-2 text-brand-ivory hover:bg-white"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span data-testid="qty-value" className="min-w-8 text-center text-base font-extrabold">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    aria-label="زيادة الكمية"
                    data-testid="qty-increase"
                    onClick={() => setQuantity((q) => Math.min(product.max_quantity || 50, q + 1))}
                    className="rounded-full p-2 text-brand-ivory hover:bg-white"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={!isAvailable}
              data-testid="add-to-cart-btn"
              onClick={handleAddToCart}
              className="btn-gold flex-1 py-3.5 text-base"
            >
              <ShoppingBag className="h-5 w-5" />
              <span>
                {isByGram
                  ? `أضف إلى السلة (${weightGrams} جرام — السعر عند الكاشير)`
                  : isCashierPriced
                  ? 'أضف إلى السلة (السعر عند الكاشير)'
                  : `أضف إلى السلة — ${formatCurrency(estimatedTotal, currency)}`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
