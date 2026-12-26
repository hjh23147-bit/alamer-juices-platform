'use client';

import { useCallback, useEffect, useState } from 'react';
import { Archive, Edit3, Plus, Trash2 } from 'lucide-react';
import { ConfirmModal } from '@/components/shared/ConfirmModal';
import { apiFetch } from '@/lib/client/api';
import { type CategoryRecord } from '@/services/catalog.service';

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [sortOrder, setSortOrder] = useState(0);
  const [isPublished, setIsPublished] = useState(true);
  const [isArchived, setIsArchived] = useState(false);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<CategoryRecord | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch<{ categories: CategoryRecord[] }>('/api/admin/categories');
      setCategories(data.categories);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر جلب الأقسام.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const resetForm = () => {
    setEditingId(null);
    setNameAr('');
    setNameEn('');
    setSlug('');
    setDescription('');
    setSortOrder(categories.length + 1);
    setIsPublished(true);
    setIsArchived(false);
  };

  const startEdit = (cat: CategoryRecord) => {
    setEditingId(cat.id);
    setNameAr(cat.name_ar);
    setNameEn(cat.name_en ?? '');
    setSlug(cat.slug);
    setDescription(cat.description ?? '');
    setSortOrder(cat.sort_order);
    setIsPublished(cat.is_published);
    setIsArchived(cat.is_archived);
    setError(null);
    setMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const payload = {
        name_ar: nameAr.trim(),
        name_en: nameEn.trim() || null,
        slug: slug.trim() || undefined,
        description: description.trim() || null,
        sort_order: Number(sortOrder) || 0,
        is_published: isPublished,
        is_archived: isArchived,
      };
      if (editingId) {
        await apiFetch(`/api/admin/categories/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setMessage('تم تحديث القسم بنجاح.');
      } else {
        await apiFetch('/api/admin/categories', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setMessage('تم إنشاء القسم بنجاح.');
      }
      resetForm();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ القسم.');
    } finally {
      setSaving(false);
    }
  };

  const toggleArchive = async (cat: CategoryRecord) => {
    setError(null);
    try {
      await apiFetch(`/api/admin/categories/${cat.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_archived: !cat.is_archived, is_published: cat.is_archived }),
      });
      setMessage(cat.is_archived ? 'تم استعادة القسم.' : 'تمت أرشفة القسم.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحديث القسم.');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setError(null);
    try {
      await apiFetch(`/api/admin/categories/${deleteTarget.id}`, { method: 'DELETE' });
      setMessage('تم حذف القسم بنجاح.');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حذف القسم.');
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-brand-ivory">إدارة الأقسام</h1>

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

      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={handleSubmit} className="card-luxury h-fit space-y-3.5 p-5 lg:col-span-5">
          <h2 className="text-base font-extrabold text-brand-gold">
            {editingId ? 'تعديل القسم' : 'إضافة قسم جديد'}
          </h2>
          <div>
            <label htmlFor="cat_name_ar" className="mb-1 block text-xs font-bold">
              الاسم العربي *
            </label>
            <input
              id="cat_name_ar"
              required
              value={nameAr}
              onChange={(e) => setNameAr(e.target.value)}
              className="input-luxury text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="cat_name_en" className="mb-1 block text-xs font-bold">
                الاسم الإنجليزي
              </label>
              <input
                id="cat_name_en"
                dir="ltr"
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                className="input-luxury text-end text-xs"
              />
            </div>
            <div>
              <label htmlFor="cat_slug" className="mb-1 block text-xs font-bold">
                الرابط المختصر (slug)
              </label>
              <input
                id="cat_slug"
                dir="ltr"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="تلقائي إن تُرك فارغاً"
                className="input-luxury text-end text-xs"
              />
            </div>
          </div>
          <div>
            <label htmlFor="cat_desc" className="mb-1 block text-xs font-bold">
              الوصف
            </label>
            <textarea
              id="cat_desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="input-luxury text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="cat_order" className="mb-1 block text-xs font-bold">
                ترتيب العرض
              </label>
              <input
                id="cat_order"
                type="number"
                min={0}
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value))}
                className="input-luxury text-xs"
              />
            </div>
            <label className="mt-5 flex cursor-pointer items-center gap-2 text-xs font-bold">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="h-4 w-4 accent-brand-gold"
              />
              <span>منشور في المتجر</span>
            </label>
          </div>
          <div className="flex gap-2 pt-2">
            <button type="submit" disabled={saving} data-testid="save-category-btn" className="btn-gold flex-1 py-2.5 text-xs">
              <Plus className="h-4 w-4" />
              <span>{editingId ? 'حفظ التعديلات' : 'إنشاء القسم'}</span>
            </button>
            {editingId && (
              <button type="button" onClick={resetForm} className="btn-ghost py-2.5 text-xs">
                إلغاء
              </button>
            )}
          </div>
        </form>

        <div className="card-luxury space-y-3 p-5 lg:col-span-7">
          <h2 className="text-base font-extrabold text-brand-ivory">الأقسام المسجلة ({categories.length})</h2>
          {loading ? (
            <p className="py-6 text-center text-xs text-brand-muted">جاري التحميل...</p>
          ) : (
            <div className="space-y-2.5">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  data-testid={`admin-category-row-${cat.slug}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-orange-100 bg-brand-surface/70 p-3.5 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <strong className="text-sm text-brand-ivory">{cat.name_ar}</strong>
                      {cat.is_archived ? (
                        <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                          مؤرشف
                        </span>
                      ) : cat.is_published ? (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          منشور
                        </span>
                      ) : (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          مخفي
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-[11px] text-brand-muted">
                      الرابط: <span dir="ltr" className="font-mono">{cat.slug}</span> • الترتيب:{' '}
                      {cat.sort_order} • المنتجات: {cat.product_count ?? 0} (منشور:{' '}
                      {cat.published_product_count ?? 0})
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => startEdit(cat)}
                      className="rounded-lg border border-orange-200 bg-white p-2 text-brand-ivory hover:border-brand-gold"
                      title="تعديل"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleArchive(cat)}
                      className="rounded-lg border border-amber-300 bg-amber-50 p-2 text-amber-700 hover:bg-amber-100"
                      title={cat.is_archived ? 'استعادة' : 'أرشفة'}
                    >
                      <Archive className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(cat)}
                      className="rounded-lg border border-rose-200 bg-rose-50 p-2 text-rose-600 hover:bg-rose-100"
                      title="حذف"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="تأكيد حذف القسم"
        message={`هل تريد حذف القسم "${deleteTarget?.name_ar ?? ''}"؟ سيمنع النظام الحذف إذا كان القسم مرتبطاً بمنتجات.`}
        confirmLabel="حذف القسم"
        destructive
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
