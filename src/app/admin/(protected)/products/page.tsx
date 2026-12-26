'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Edit3, Plus, Power, Search, Trash2 } from 'lucide-react';
import { ConfirmModal } from '@/components/shared/ConfirmModal';
import { apiFetch } from '@/lib/client/api';
import { formatCurrency } from '@/lib/utils/arabic';
import { type AddonRecord, type CategoryRecord, type ProductRecord } from '@/services/catalog.service';

const PUB_LABELS: Record<string, { label: string; cls: string }> = {
  draft: { label: 'مسودة', cls: 'bg-amber-50 text-amber-800 border-amber-300' },
  published: { label: 'منشور', cls: 'bg-emerald-50 text-emerald-800 border-emerald-300' },
  unavailable: { label: 'غير متوفر', cls: 'bg-rose-50 text-rose-800 border-rose-300' },
  archived: { label: 'مؤرشف', cls: 'bg-slate-100 text-slate-700 border-slate-300' },
};

const PAGE_SIZE = 50;

export default function AdminProductsPage() {
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [addons, setAddons] = useState<AddonRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [status, setStatus] = useState('');
  const [needsReviewOnly, setNeedsReviewOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProductRecord | null>(null);

  // Quick Addon creator
  const [addonName, setAddonName] = useState('');
  const [addonPrice, setAddonPrice] = useState('200');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (categoryId) qs.set('categoryId', categoryId);
      if (status) qs.set('status', status);
      if (needsReviewOnly) qs.set('needsReview', 'true');

      const [prodData, catData, addonData] = await Promise.all([
        apiFetch<{ products: ProductRecord[] }>(`/api/admin/products?${qs.toString()}`),
        apiFetch<{ categories: CategoryRecord[] }>('/api/admin/categories'),
        apiFetch<{ addons: AddonRecord[] }>('/api/admin/addons'),
      ]);
      setProducts(prodData.products);
      setCategories(catData.categories);
      setAddons(addonData.addons);
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل المنتجات.');
    } finally {
      setLoading(false);
    }
  }, [search, categoryId, status, needsReviewOnly]);

  useEffect(() => {
    load();
  }, [load]);

  const handleToggleAvailability = async (p: ProductRecord) => {
    setTogglingId(p.id);
    setError(null);
    setMessage(null);
    const nextAvailability = p.availability_status === 'available' ? 'unavailable' : 'available';
    try {
      await apiFetch(`/api/admin/products/${p.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          category_id: p.category_id,
          item_code: p.item_code,
          name_ar: p.name_ar,
          name_en: p.name_en,
          slug: p.slug,
          description: p.description,
          base_price: p.base_price,
          pricing_mode: p.pricing_mode ?? 'fixed',
          currency: p.currency,
          image_urls: p.image_urls,
          availability_status: nextAvailability,
          publication_status: p.publication_status,
          promo_badge: p.promo_badge,
          min_quantity: p.min_quantity,
          max_quantity: p.max_quantity,
          is_featured: p.is_featured,
          sort_order: p.sort_order,
          needs_review: p.needs_review,
          review_reason: p.review_reason,
          variants: p.variants.map((v, idx) => ({
            id: v.id,
            name: v.name,
            price: v.price,
            is_available: v.is_available,
            sort_order: v.sort_order ?? idx,
          })),
          addons: p.addons.map((a, idx) => ({
            addon_id: a.id,
            is_required: Boolean(a.is_required),
            max_select: a.max_select ?? 3,
            sort_order: idx,
          })),
        }),
      });
      setMessage(
        nextAvailability === 'available'
          ? `تمت إعادة تفعيل توفر «${p.name_ar}».`
          : `تم إيقاف توفر «${p.name_ar}» مؤقتاً.`
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحديث حالة التوفر.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleCreateAddon = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/api/admin/addons', {
        method: 'POST',
        body: JSON.stringify({
          name_ar: addonName.trim(),
          price: Number(addonPrice) || 0,
          is_active: true,
        }),
      });
      setAddonName('');
      setAddonPrice('200');
      setMessage('تمت إضافة الخيار الإضافي بنجاح.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إنشاء الإضافة.');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/api/admin/products/${deleteTarget.id}`, { method: 'DELETE' });
      setMessage('تم حذف المنتج.');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حذف المنتج.');
      setDeleteTarget(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(products.length / PAGE_SIZE));
  const pagedProducts = products.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const reviewCountInList = products.filter((p) => p.needs_review).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-ivory">إدارة المنتجات والإضافات</h1>
          <p className="mt-1 text-xs text-brand-muted">
            إجمالي النتائج: <strong>{products.length}</strong> صنف — أي تعديل في الأسعار أو التوفر
            يظهر مباشرة في المتجر، بينما تبقى الأصناف غير المكتملة في قائمة المراجعة كمسودات.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="filter-needs-review-btn"
            onClick={() => setNeedsReviewOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-extrabold transition-colors ${
              needsReviewOnly
                ? 'border-amber-500 bg-amber-500 text-white shadow-sm'
                : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
            }`}
          >
            <AlertTriangle className="h-4 w-4" />
            <span>
              {needsReviewOnly
                ? 'عرض جميع المنتجات'
                : `قائمة المراجعة (${reviewCountInList})`}
            </span>
          </button>
          <Link href="/admin/products/new" data-testid="new-product-link" className="btn-gold py-2.5 text-xs">
            <Plus className="h-4 w-4" />
            <span>إضافة منتج جديد</span>
          </Link>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-bold text-rose-800">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-bold text-emerald-800">
          {message}
        </div>
      )}

      {/* Filters */}
      <div className="card-luxury grid gap-3 p-4 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute right-3 top-3.5 h-4 w-4 text-brand-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث باسم المنتج أو رقم الصنف..."
            className="input-luxury pr-9 text-xs"
          />
        </div>
        <select
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="input-luxury text-xs"
        >
          <option value="">كل الأقسام</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name_ar}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="input-luxury text-xs"
        >
          <option value="">كل الحالات</option>
          <option value="draft">مسودة</option>
          <option value="published">منشور</option>
          <option value="unavailable">غير متوفر</option>
          <option value="archived">مؤرشف</option>
        </select>
      </div>

      {/* Products Table */}
      <div className="card-luxury overflow-x-auto p-4">
        {loading ? (
          <p className="py-8 text-center text-xs text-brand-muted">جاري التحميل...</p>
        ) : (
          <>
            <table className="w-full min-w-[780px] text-start text-xs">
              <thead className="border-b border-orange-100 text-brand-muted">
                <tr>
                  <th className="py-2.5 text-start">الرقم</th>
                  <th className="py-2.5 text-start">المنتج</th>
                  <th className="py-2.5 text-start">القسم</th>
                  <th className="py-2.5 text-start">السعر / الأحجام</th>
                  <th className="py-2.5 text-start">النشر</th>
                  <th className="py-2.5 text-start">التوفر</th>
                  <th className="py-2.5 text-start">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-orange-50">
                {pagedProducts.map((p) => {
                  const pub = PUB_LABELS[p.publication_status] ?? PUB_LABELS.draft!;
                  return (
                    <tr key={p.id} className="hover:bg-brand-surface/70">
                      <td className="py-3 font-mono text-[11px] font-bold text-brand-muted">
                        {p.item_code ? `#${p.item_code}` : '—'}
                      </td>
                      <td className="py-3">
                        <div className="flex flex-wrap items-center gap-1.5 font-bold text-brand-ivory">
                          <span>{p.name_ar}</span>
                          {p.needs_review && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                              <AlertTriangle className="h-3 w-3" />
                              يحتاج مراجعة
                            </span>
                          )}
                        </div>
                        {p.needs_review && p.review_reason && (
                          <div className="mt-0.5 text-[10px] font-semibold text-amber-800">
                            {p.review_reason}
                            {p.source_image ? ` (${p.source_image})` : ''}
                          </div>
                        )}
                      </td>
                      <td className="py-3 text-brand-muted">{p.category_name_ar}</td>
                      <td className="py-3">
                        {p.pricing_mode === 'by_gram' ? (
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                            بالجرام (تسعير كاشير)
                          </span>
                        ) : p.pricing_mode === 'cashier_priced' ? (
                          <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-amber-800">
                            يُسعّر عند الكاشير
                          </span>
                        ) : p.variants.length > 0 ? (
                          <span className="font-bold text-brand-gold-dark">{p.variants.length} أحجام</span>
                        ) : p.base_price !== null ? (
                          <span className="font-bold text-brand-gold-dark">
                            {formatCurrency(p.base_price, { code: p.currency })}
                          </span>
                        ) : (
                          <span className="font-semibold text-amber-700">غير مسعّر بعد</span>
                        )}
                      </td>
                      <td className="py-3">
                        <span className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold ${pub.cls}`}>
                          {pub.label}
                        </span>
                      </td>
                      <td className="py-3">
                        {p.availability_status === 'available' ? (
                          <span className="font-bold text-emerald-700">متوفر</span>
                        ) : (
                          <span className="font-bold text-rose-700">غير متوفر</span>
                        )}
                      </td>
                      <td className="py-3">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={togglingId === p.id}
                            onClick={() => handleToggleAvailability(p)}
                            className={`rounded-lg border p-1.5 ${
                              p.availability_status === 'available'
                                ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            }`}
                            title={
                              p.availability_status === 'available'
                                ? 'إيقاف التوفر مؤقتاً'
                                : 'إعادة تفعيل التوفر'
                            }
                          >
                            <Power className="h-3.5 w-3.5" />
                          </button>
                          <Link
                            href={`/admin/products/${p.id}`}
                            className="rounded-lg border border-orange-200 bg-brand-surface p-1.5 text-brand-gold-dark hover:border-brand-gold"
                            title="تعديل"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(p)}
                            className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                            title="حذف"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {totalPages > 1 && (
              <div className="mt-4 flex items-center justify-between border-t border-orange-100 pt-3 text-xs">
                <span className="text-brand-muted">
                  صفحة <strong>{page}</strong> من <strong>{totalPages}</strong>
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="btn-ghost px-3 py-1.5 text-xs disabled:opacity-40"
                  >
                    السابق
                  </button>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="btn-ghost px-3 py-1.5 text-xs disabled:opacity-40"
                  >
                    التالي
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Addons Library Manager */}
      <section className="card-luxury space-y-4 p-5">
        <h2 className="text-base font-extrabold text-brand-gold">
          مكتبة الإضافات الاختيارية ({addons.length})
        </h2>
        <form onSubmit={handleCreateAddon} className="flex flex-wrap items-end gap-3">
          <div className="min-w-[200px] flex-1">
            <label htmlFor="addon_name" className="mb-1 block text-xs font-bold">
              اسم الإضافة (مثال: مكسرات، عسل طبيعي، آيس كريم)
            </label>
            <input
              id="addon_name"
              required
              value={addonName}
              onChange={(e) => setAddonName(e.target.value)}
              className="input-luxury text-xs"
            />
          </div>
          <div className="w-36">
            <label htmlFor="addon_price" className="mb-1 block text-xs font-bold">
              السعر
            </label>
            <input
              id="addon_price"
              type="number"
              min={0}
              required
              value={addonPrice}
              onChange={(e) => setAddonPrice(e.target.value)}
              className="input-luxury text-xs"
            />
          </div>
          <button type="submit" data-testid="create-addon-btn" className="btn-outline-gold py-3 text-xs">
            + إضافة خيار
          </button>
        </form>

        {addons.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-2">
            {addons.map((a) => (
              <span
                key={a.id}
                className="inline-flex items-center gap-2 rounded-xl border border-orange-200 bg-brand-surface px-3 py-1.5 text-xs"
              >
                <strong className="text-brand-ivory">{a.name_ar}</strong>
                <span className="font-bold text-brand-gold-dark">{a.price}</span>
              </span>
            ))}
          </div>
        )}
      </section>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="تأكيد حذف المنتج"
        message={`هل تريد حذف المنتج "${deleteTarget?.name_ar ?? ''}"؟ الطلبات السابقة تحتفظ بنسخة ثابتة من بياناته.`}
        confirmLabel="حذف"
        destructive
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
