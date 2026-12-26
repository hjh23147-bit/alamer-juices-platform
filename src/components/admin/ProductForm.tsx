'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, Plus, Save, Trash2, Upload } from 'lucide-react';
import { apiFetch } from '@/lib/client/api';
import {
  type AddonRecord,
  type CategoryRecord,
  type ProductImage,
  type ProductRecord,
} from '@/services/catalog.service';

interface VariantDraft {
  id?: string;
  name: string;
  price: string;
  is_available: boolean;
}

interface ProductFormProps {
  existingProduct?: ProductRecord | null;
}

export function ProductForm({ existingProduct }: ProductFormProps) {
  const router = useRouter();
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [allAddons, setAllAddons] = useState<AddonRecord[]>([]);

  const [categoryId, setCategoryId] = useState(existingProduct?.category_id ?? '');
  const [itemCode, setItemCode] = useState(existingProduct?.item_code ?? '');
  const [needsReview, setNeedsReview] = useState(existingProduct?.needs_review ?? false);
  const reviewReason = existingProduct?.review_reason ?? '';
  const [nameAr, setNameAr] = useState(existingProduct?.name_ar ?? '');
  const [nameEn, setNameEn] = useState(existingProduct?.name_en ?? '');
  const [slug, setSlug] = useState(existingProduct?.slug ?? '');
  const [description, setDescription] = useState(existingProduct?.description ?? '');
  const [basePrice, setBasePrice] = useState(
    existingProduct?.base_price !== null && existingProduct?.base_price !== undefined
      ? String(existingProduct.base_price)
      : ''
  );
  const [pricingMode, setPricingMode] = useState<'fixed' | 'by_gram' | 'cashier_priced'>(
    existingProduct?.pricing_mode ?? 'fixed'
  );
  const currency = existingProduct?.currency ?? 'YER';
  const [availabilityStatus, setAvailabilityStatus] = useState<'available' | 'unavailable'>(
    existingProduct?.availability_status ?? 'available'
  );
  const [publicationStatus, setPublicationStatus] = useState<
    'draft' | 'published' | 'unavailable' | 'archived'
  >(existingProduct?.publication_status ?? 'draft');
  const [promoBadge, setPromoBadge] = useState(existingProduct?.promo_badge ?? '');
  const [minQty, setMinQty] = useState(String(existingProduct?.min_quantity ?? 1));
  const [maxQty, setMaxQty] = useState(String(existingProduct?.max_quantity ?? 50));
  const [isFeatured, setIsFeatured] = useState(existingProduct?.is_featured ?? false);
  const [sortOrder, setSortOrder] = useState(String(existingProduct?.sort_order ?? 0));

  const [images, setImages] = useState<ProductImage[]>(existingProduct?.image_urls ?? []);
  const [imageAlt, setImageAlt] = useState('');
  const [uploading, setUploading] = useState(false);

  const [variants, setVariants] = useState<VariantDraft[]>(
    existingProduct?.variants.map((v) => ({
      id: v.id,
      name: v.name,
      price: String(v.price),
      is_available: v.is_available,
    })) ?? []
  );

  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>(
    existingProduct?.addons.map((a) => a.id) ?? []
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      apiFetch<{ categories: CategoryRecord[] }>('/api/admin/categories'),
      apiFetch<{ addons: AddonRecord[] }>('/api/admin/addons'),
    ])
      .then(([catRes, addRes]) => {
        setCategories(catRes.categories);
        setAllAddons(addRes.addons);
        if (!existingProduct && !categoryId && catRes.categories[0]) {
          setCategoryId(catRes.categories[0].id);
        }
      })
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('alt', imageAlt.trim() || nameAr.trim() || 'صورة منتج عصائر الأمير');
      const res = await apiFetch<{ media: { url: string; thumbUrl: string; altText: string } }>(
        '/api/admin/media/upload',
        { method: 'POST', body: fd }
      );
      setImages((prev) => [
        ...prev,
        { url: res.media.url, thumbUrl: res.media.thumbUrl, alt: res.media.altText },
      ]);
      setImageAlt('');
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message} (يمكنك حفظ المنتج كمسودة حتى معالجة الصورة).`
          : 'تعذر رفع الصورة.'
      );
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const addVariant = () => {
    setVariants((prev) => [...prev, { name: '', price: '', is_available: true }]);
  };

  const toggleAddon = (addonId: string) => {
    setSelectedAddonIds((prev) =>
      prev.includes(addonId) ? prev.filter((id) => id !== addonId) : [...prev, addonId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);

    try {
      const payload = {
        category_id: categoryId,
        item_code: itemCode.trim() || null,
        name_ar: nameAr.trim(),
        name_en: nameEn.trim() || null,
        slug: slug.trim() || undefined,
        description: description.trim() || null,
        base_price: pricingMode === 'fixed' && basePrice.trim() !== '' ? Number(basePrice) : null,
        pricing_mode: pricingMode,
        currency,
        image_urls: images,
        availability_status: availabilityStatus,
        publication_status: publicationStatus,
        promo_badge: promoBadge.trim() || null,
        min_quantity: Number(minQty) || 1,
        max_quantity: Number(maxQty) || 50,
        is_featured: isFeatured,
        sort_order: Number(sortOrder) || 0,
        needs_review: needsReview,
        review_reason: needsReview ? reviewReason.trim() || null : null,
        variants: variants
          .filter((v) => v.name.trim().length > 0)
          .map((v, idx) => ({
            ...(v.id ? { id: v.id } : {}),
            name: v.name.trim(),
            price: Number(v.price) || 0,
            is_available: v.is_available,
            sort_order: idx,
          })),
        addons: selectedAddonIds.map((addonId, idx) => ({
          addon_id: addonId,
          is_required: false,
          max_select: 3,
          sort_order: idx,
        })),
      };

      if (existingProduct) {
        await apiFetch(`/api/admin/products/${existingProduct.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setMessage('تم حفظ التعديلات بنجاح.');
        router.refresh();
      } else {
        const res = await apiFetch<{ product: ProductRecord }>('/api/admin/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        router.push(`/admin/products/${res.product.id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ المنتج.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/admin/products" className="btn-ghost py-2 text-xs">
            <ArrowRight className="h-4 w-4" />
            <span>المنتجات</span>
          </Link>
          <h1 className="text-xl font-extrabold text-brand-ivory">
            {existingProduct ? `تعديل: ${existingProduct.name_ar}` : 'إضافة منتج جديد'}
          </h1>
        </div>
        <button type="submit" disabled={saving} data-testid="save-product-btn" className="btn-gold py-2.5 text-xs">
          <Save className="h-4 w-4" />
          <span>{saving ? 'جاري الحفظ...' : 'حفظ المنتج'}</span>
        </button>
      </div>

      {error && (
        <div role="alert" data-testid="product-form-error" className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-bold text-rose-800">
          {error}
        </div>
      )}
      {message && (
        <div data-testid="product-form-success" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-bold text-emerald-800">
          {message}
        </div>
      )}

      {existingProduct?.needs_review && (
        <div className="space-y-2 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
          <div className="flex items-center gap-2 font-extrabold text-amber-800">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>صنف محجوز في قائمة المراجعة (غير منشور حتى الاعتماد)</span>
          </div>
          {existingProduct.review_reason && (
            <p className="font-semibold">سبب الحجز: {existingProduct.review_reason}</p>
          )}
          {existingProduct.source_image && (
            <p className="text-brand-muted">
              الصورة المصدرية: <code dir="ltr">{existingProduct.source_image}</code>
              {existingProduct.raw_price_text ? ` — النص الأصلي للسعر: ${existingProduct.raw_price_text}` : ''}
            </p>
          )}
          <label className="mt-1 flex cursor-pointer items-center gap-2 font-bold text-amber-900">
            <input
              type="checkbox"
              checked={!needsReview}
              onChange={(e) => setNeedsReview(!e.target.checked)}
              className="h-4 w-4 accent-emerald-600"
            />
            <span>تمت المراجعة البشرية — أزل علامة المراجعة عند الحفظ</span>
          </label>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Main info */}
        <div className="space-y-5 lg:col-span-8">
          <section className="card-luxury space-y-4 p-5">
            <h2 className="text-base font-extrabold text-brand-gold">البيانات الأساسية</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="prod_name_ar" className="mb-1 block text-xs font-bold">
                  الاسم العربي *
                </label>
                <input
                  id="prod_name_ar"
                  required
                  value={nameAr}
                  onChange={(e) => setNameAr(e.target.value)}
                  className="input-luxury text-xs"
                />
              </div>
              <div>
                <label htmlFor="prod_name_en" className="mb-1 block text-xs font-bold">
                  الاسم الإنجليزي
                </label>
                <input
                  id="prod_name_en"
                  dir="ltr"
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  className="input-luxury text-end text-xs"
                />
              </div>
              <div>
                <label htmlFor="prod_category" className="mb-1 block text-xs font-bold">
                  القسم *
                </label>
                <select
                  id="prod_category"
                  required
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="input-luxury text-xs"
                >
                  <option value="">-- اختر القسم --</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name_ar}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="prod_item_code" className="mb-1 block text-xs font-bold">
                  رقم الصنف الأصلي (POS Code)
                </label>
                <input
                  id="prod_item_code"
                  dir="ltr"
                  value={itemCode}
                  onChange={(e) => setItemCode(e.target.value)}
                  placeholder="مثال: 104"
                  className="input-luxury text-end font-mono text-xs"
                />
              </div>
              <div>
                <label htmlFor="prod_slug" className="mb-1 block text-xs font-bold">
                  الرابط المختصر (slug)
                </label>
                <input
                  id="prod_slug"
                  dir="ltr"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="تلقائي عند تركه فارغاً"
                  className="input-luxury text-end text-xs"
                />
              </div>
            </div>

            <div>
              <label htmlFor="prod_desc" className="mb-1 block text-xs font-bold">
                الوصف
              </label>
              <textarea
                id="prod_desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="input-luxury text-xs"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="prod_pricing_mode" className="mb-1 block text-xs font-bold">
                  نظام التسعير
                </label>
                <select
                  id="prod_pricing_mode"
                  value={pricingMode}
                  onChange={(e) => setPricingMode(e.target.value as typeof pricingMode)}
                  className="input-luxury text-xs"
                >
                  <option value="fixed">سعر ثابت</option>
                  <option value="by_gram">بالجرام (يُحتسب عند الكاشير)</option>
                  <option value="cashier_priced">يُحتسب عند الكاشير عند السداد</option>
                </select>
              </div>
              <div>
                <label htmlFor="prod_price" className="mb-1 block text-xs font-bold">
                  السعر الأساسي ({currency})
                </label>
                <input
                  id="prod_price"
                  type="number"
                  min={0}
                  step="any"
                  disabled={pricingMode !== 'fixed'}
                  value={pricingMode === 'fixed' ? basePrice : ''}
                  onChange={(e) => setBasePrice(e.target.value)}
                  placeholder={pricingMode === 'fixed' ? 'اتركه فارغاً للمسودة' : 'يُحتسب عند الكاشير'}
                  className="input-luxury text-xs disabled:opacity-60"
                />
              </div>
              <div>
                <label htmlFor="prod_badge" className="mb-1 block text-xs font-bold">
                  شارة ترويجية (اختياري)
                </label>
                <input
                  id="prod_badge"
                  value={promoBadge}
                  onChange={(e) => setPromoBadge(e.target.value)}
                  placeholder="مثال: الأكثر طلباً"
                  className="input-luxury text-xs"
                />
              </div>
            </div>
          </section>

          {/* Variants */}
          <section className="card-luxury space-y-3 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-brand-gold">الأحجام / الحصص (Variants)</h2>
              <button
                type="button"
                data-testid="add-variant-btn"
                onClick={addVariant}
                className="btn-outline-gold px-3 py-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>إضافة حجم</span>
              </button>
            </div>
            {variants.length === 0 ? (
              <p className="text-xs text-brand-muted">
                بدون أحجام إضافية سيستخدم المنتج السعر الأساسي مباشرة.
              </p>
            ) : (
              <div className="space-y-2.5">
                {variants.map((v, idx) => (
                  <div key={idx} className="grid grid-cols-12 items-center gap-2">
                    <input
                      placeholder="اسم الحجم (صغير / وسط / كبير)"
                      value={v.name}
                      data-testid={`variant-name-${idx}`}
                      onChange={(e) =>
                        setVariants((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, name: e.target.value } : row))
                        )
                      }
                      className="input-luxury col-span-5 text-xs"
                    />
                    <input
                      type="number"
                      min={0}
                      placeholder="السعر"
                      value={v.price}
                      data-testid={`variant-price-${idx}`}
                      onChange={(e) =>
                        setVariants((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, price: e.target.value } : row))
                        )
                      }
                      className="input-luxury col-span-4 text-xs"
                    />
                    <label className="col-span-2 flex items-center gap-1 text-[11px]">
                      <input
                        type="checkbox"
                        checked={v.is_available}
                        onChange={(e) =>
                          setVariants((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, is_available: e.target.checked } : row
                            )
                          )
                        }
                        className="accent-brand-gold"
                      />
                      متاح
                    </label>
                    <button
                      type="button"
                      onClick={() => setVariants((prev) => prev.filter((_, i) => i !== idx))}
                      className="col-span-1 text-rose-400 hover:text-rose-300"
                      aria-label="حذف الحجم"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Addons Linking */}
          <section className="card-luxury space-y-3 p-5">
            <h2 className="text-base font-extrabold text-brand-gold">الإضافات الاختيارية المتاحة لهذا المنتج</h2>
            {allAddons.length === 0 ? (
              <p className="text-xs text-brand-muted">
                أضف خيارات إضافية أولاً من صفحة إدارة المنتجات لتتمكن من ربطها هنا.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {allAddons.map((addon) => {
                  const active = selectedAddonIds.includes(addon.id);
                  return (
                    <button
                      key={addon.id}
                      type="button"
                      onClick={() => toggleAddon(addon.id)}
                      className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                        active
                          ? 'border-brand-gold bg-brand-surface text-brand-gold-dark'
                          : 'border-orange-100 bg-white text-brand-muted'
                      }`}
                    >
                      {addon.name_ar} (+{addon.price})
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Side Column: Status & Images */}
        <div className="space-y-5 lg:col-span-4">
          <section className="card-luxury space-y-4 p-5">
            <h2 className="text-base font-extrabold text-brand-gold">النشر والتوفر</h2>
            <div>
              <label htmlFor="pub_status" className="mb-1 block text-xs font-bold">
                حالة النشر
              </label>
              <select
                id="pub_status"
                data-testid="product-publication-status"
                value={publicationStatus}
                onChange={(e) => setPublicationStatus(e.target.value as typeof publicationStatus)}
                className="input-luxury text-xs"
              >
                <option value="draft">مسودة (غير مرئي للعميل)</option>
                <option value="published">منشور (مرئي في المتجر)</option>
                <option value="unavailable">غير متوفر</option>
                <option value="archived">مؤرشف</option>
              </select>
            </div>

            <div>
              <label htmlFor="avail_status" className="mb-1 block text-xs font-bold">
                حالة التوفر
              </label>
              <select
                id="avail_status"
                value={availabilityStatus}
                onChange={(e) => setAvailabilityStatus(e.target.value as typeof availabilityStatus)}
                className="input-luxury text-xs"
              >
                <option value="available">متوفر</option>
                <option value="unavailable">غير متوفر حالياً</option>
              </select>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-bold">أقل كمية</label>
                <input
                  type="number"
                  min={1}
                  value={minQty}
                  onChange={(e) => setMinQty(e.target.value)}
                  className="input-luxury text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold">أقصى كمية</label>
                <input
                  type="number"
                  min={1}
                  value={maxQty}
                  onChange={(e) => setMaxQty(e.target.value)}
                  className="input-luxury text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold">الترتيب</label>
                <input
                  type="number"
                  min={0}
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  className="input-luxury text-xs"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs font-bold">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="h-4 w-4 accent-brand-gold"
              />
              <span>إظهار في الأصناف المميزة بالرئيسية</span>
            </label>
          </section>

          {/* Image Uploader */}
          <section className="card-luxury space-y-3 p-5">
            <h2 className="text-base font-extrabold text-brand-gold">صور المنتج الحقيقية</h2>
            <input
              type="text"
              value={imageAlt}
              onChange={(e) => setImageAlt(e.target.value)}
              placeholder="النص البديل للصورة (Alt text)..."
              className="input-luxury text-xs"
            />
            <label className="btn-outline-gold w-full cursor-pointer justify-center py-2.5 text-xs">
              <Upload className="h-4 w-4" />
              <span>{uploading ? 'جاري المعالجة والرفع...' : 'رفع صورة (JPG / PNG / WebP)'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={uploading}
                onChange={handleImageUpload}
                className="hidden"
              />
            </label>

            {images.length > 0 && (
              <div className="grid grid-cols-2 gap-2 pt-2">
                {images.map((img, idx) => (
                  <div key={idx} className="relative overflow-hidden rounded-xl border border-orange-200">
                    <img
                      src={img.thumbUrl || img.url}
                      alt={img.alt}
                      className="h-24 w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute left-1.5 top-1.5 rounded-lg bg-white/90 p-1 text-rose-600 shadow"
                      aria-label="إزالة الصورة"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </form>
  );
}
