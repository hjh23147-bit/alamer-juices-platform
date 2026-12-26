'use client';

import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '@/lib/client/api';
import { formatDateTimeAden } from '@/lib/utils/arabic';
import { type CategoryRecord, type OfferRecord, type ProductRecord } from '@/services/catalog.service';

export default function AdminOffersPage() {
  const [offers, setOffers] = useState<OfferRecord[]>([]);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed_amount' | 'special_price'>('percentage');
  const [discountValue, setDiscountValue] = useState('10');
  const [startsAt, setStartsAt] = useState(() => new Date().toISOString().slice(0, 16));
  const [endsAt, setEndsAt] = useState(() =>
    new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 16)
  );
  const [isActive, setIsActive] = useState(true);
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);

  const load = useCallback(async () => {
    try {
      const [oRes, pRes, cRes] = await Promise.all([
        apiFetch<{ offers: OfferRecord[] }>('/api/admin/offers'),
        apiFetch<{ products: ProductRecord[] }>('/api/admin/products'),
        apiFetch<{ categories: CategoryRecord[] }>('/api/admin/categories'),
      ]);
      setOffers(oRes.offers);
      setProducts(pRes.products);
      setCategories(cRes.categories);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل العروض.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      // Interpret admin date inputs in Asia/Aden (+03:00)
      const startIso = `${startsAt}:00+03:00`;
      const endIso = `${endsAt}:00+03:00`;

      await apiFetch('/api/admin/offers', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || null,
          discount_type: discountType,
          discount_value: Number(discountValue) || 0,
          starts_at: startIso,
          ends_at: endIso,
          is_active: isActive,
          product_ids: selectedProducts,
          category_ids: selectedCategories,
        }),
      });
      setTitle('');
      setDescription('');
      setSelectedProducts([]);
      setSelectedCategories([]);
      setMessage('تم إنشاء العرض بنجاح.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إنشاء العرض.');
    }
  };

  const toggleActive = async (offer: OfferRecord) => {
    try {
      await apiFetch(`/api/admin/offers/${offer.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: offer.title,
          description: offer.description,
          image_url: offer.image_url,
          discount_type: offer.discount_type,
          discount_value: offer.discount_value,
          starts_at: offer.starts_at,
          ends_at: offer.ends_at,
          is_active: !offer.is_active,
          product_ids: offer.product_ids,
          category_ids: offer.category_ids,
        }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحديث العرض.');
    }
  };

  const removeOffer = async (id: string) => {
    try {
      await apiFetch(`/api/admin/offers/${id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حذف العرض.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-brand-ivory">إدارة العروض</h1>
        <p className="mt-1 text-xs text-brand-muted">
          التوقيت المعتمد لبداية ونهاية العروض هو Asia/Aden (+03:00). العروض المنتهية لا تظهر للعملاء أبداً.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-bold text-rose-800">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-bold text-emerald-800">
          {message}
        </div>
      )}

      <form onSubmit={handleSubmit} className="card-luxury space-y-4 p-5">
        <h2 className="text-base font-extrabold text-brand-gold">إنشاء عرض جديد</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold">عنوان العرض *</label>
            <input required value={title} onChange={(e) => setTitle(e.target.value)} className="input-luxury text-xs" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">الوصف</label>
            <input value={description} onChange={(e) => setDescription(e.target.value)} className="input-luxury text-xs" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">نوع الخصم</label>
            <select
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value as typeof discountType)}
              className="input-luxury text-xs"
            >
              <option value="percentage">نسبة مئوية (%)</option>
              <option value="fixed_amount">مبلغ خصم ثابت</option>
              <option value="special_price">سعر خاص للوحدة</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">القيمة *</label>
            <input
              type="number"
              min={0}
              required
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              className="input-luxury text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">تاريخ البداية (عدن)</label>
            <input
              type="datetime-local"
              required
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
              className="input-luxury text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">تاريخ النهاية (عدن)</label>
            <input
              type="datetime-local"
              required
              value={endsAt}
              onChange={(e) => setEndsAt(e.target.value)}
              className="input-luxury text-xs"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <span className="mb-1.5 block text-xs font-bold text-brand-muted">الأقسام المشمولة:</span>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((c) => {
                const active = selectedCategories.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() =>
                      setSelectedCategories((prev) =>
                        active ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                      )
                    }
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                      active ? 'border-brand-gold bg-brand-surface text-brand-gold-dark' : 'border-orange-100 bg-white text-brand-muted'
                    }`}
                  >
                    {c.name_ar}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <span className="mb-1.5 block text-xs font-bold text-brand-muted">المنتجات المشمولة:</span>
            <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
              {products.map((p) => {
                const active = selectedProducts.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      setSelectedProducts((prev) =>
                        active ? prev.filter((id) => id !== p.id) : [...prev, p.id]
                      )
                    }
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                      active ? 'border-brand-gold bg-brand-surface text-brand-gold-dark' : 'border-orange-100 bg-white text-brand-muted'
                    }`}
                  >
                    {p.name_ar}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-bold">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-brand-gold"
            />
            <span>تفعيل العرض يدوياً</span>
          </label>
          <button type="submit" className="btn-gold py-2.5 text-xs">
            <Plus className="h-4 w-4" />
            <span>حفظ العرض</span>
          </button>
        </div>
      </form>

      <div className="card-luxury space-y-3 p-5">
        <h2 className="text-base font-extrabold text-brand-ivory">قائمة العروض ({offers.length})</h2>
        {offers.length === 0 ? (
          <p className="py-6 text-center text-xs text-brand-muted">لا توجد عروض مسجلة حالياً.</p>
        ) : (
          <div className="space-y-2.5">
            {offers.map((o) => (
              <div
                key={o.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-orange-100 bg-brand-surface/70 p-4 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <strong className="text-sm text-brand-ivory">{o.title}</strong>
                    {o.is_currently_running ? (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        ساري الآن
                      </span>
                    ) : (
                      <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                        غير نشط / منتهي
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-brand-muted">
                    من {formatDateTimeAden(o.starts_at)} إلى {formatDateTimeAden(o.ends_at)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleActive(o)}
                    className="btn-ghost px-3 py-1.5 text-xs"
                  >
                    {o.is_active ? 'تعطيل' : 'تفعيل'}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeOffer(o.id)}
                    className="rounded-lg border border-rose-200 bg-rose-50 p-2 text-rose-600"
                    aria-label="حذف العرض"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
