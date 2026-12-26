'use client';

import { useCallback, useEffect, useState } from 'react';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import { ConfirmModal } from '@/components/shared/ConfirmModal';
import { apiFetch } from '@/lib/client/api';
import { type DeliveryZone } from '@/services/delivery.service';

export default function AdminDeliveryPage() {
  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [fee, setFee] = useState('500');
  const [minimumOrder, setMinimumOrder] = useState('0');
  const [estimatedMinutes, setEstimatedMinutes] = useState('35');
  const [isActive, setIsActive] = useState(true);
  const [sortOrder, setSortOrder] = useState('0');
  const [deleteTarget, setDeleteTarget] = useState<DeliveryZone | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await apiFetch<{ zones: DeliveryZone[] }>('/api/admin/delivery-zones');
      setZones(data.zones);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر جلب مناطق التوصيل.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const reset = () => {
    setEditingId(null);
    setName('');
    setFee('500');
    setMinimumOrder('0');
    setEstimatedMinutes('35');
    setIsActive(true);
    setSortOrder(String(zones.length + 1));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      const payload = {
        name: name.trim(),
        fee: Number(fee) || 0,
        minimum_order: Number(minimumOrder) || 0,
        estimated_minutes: Number(estimatedMinutes) || 35,
        is_active: isActive,
        sort_order: Number(sortOrder) || 0,
      };
      if (editingId) {
        await apiFetch(`/api/admin/delivery-zones/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setMessage('تم تحديث منطقة التوصيل.');
      } else {
        await apiFetch('/api/admin/delivery-zones', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setMessage('تمت إضافة منطقة التوصيل.');
      }
      reset();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ المنطقة.');
    }
  };

  const toggleActive = async (z: DeliveryZone) => {
    try {
      await apiFetch(`/api/admin/delivery-zones/${z.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: !z.is_active }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحديث المنطقة.');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/api/admin/delivery-zones/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      setMessage('تم حذف المنطقة.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حذف المنطقة.');
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-brand-ivory">إدارة مناطق التوصيل</h1>
        <p className="mt-1 text-xs text-brand-muted">
          تحكم بالمناطق المفعّلة ورسوم التوصيل والحد الأدنى للطلب لكل منطقة دون تعديل الكود.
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

      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={handleSubmit} className="card-luxury h-fit space-y-3.5 p-5 lg:col-span-5">
          <h2 className="text-base font-extrabold text-brand-gold">
            {editingId ? 'تعديل منطقة توصيل' : 'إضافة منطقة توصيل'}
          </h2>
          <div>
            <label htmlFor="zone_name" className="mb-1 block text-xs font-bold">
              اسم المنطقة *
            </label>
            <input
              id="zone_name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-luxury text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="zone_fee" className="mb-1 block text-xs font-bold">
                رسوم التوصيل *
              </label>
              <input
                id="zone_fee"
                type="number"
                min={0}
                required
                value={fee}
                onChange={(e) => setFee(e.target.value)}
                className="input-luxury text-xs"
              />
            </div>
            <div>
              <label htmlFor="zone_min" className="mb-1 block text-xs font-bold">
                الحد الأدنى للطلب
              </label>
              <input
                id="zone_min"
                type="number"
                min={0}
                value={minimumOrder}
                onChange={(e) => setMinimumOrder(e.target.value)}
                className="input-luxury text-xs"
              />
            </div>
            <div>
              <label htmlFor="zone_eta" className="mb-1 block text-xs font-bold">
                المدة التقديرية (دقيقة)
              </label>
              <input
                id="zone_eta"
                type="number"
                min={5}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(e.target.value)}
                className="input-luxury text-xs"
              />
            </div>
            <div>
              <label htmlFor="zone_order" className="mb-1 block text-xs font-bold">
                الترتيب
              </label>
              <input
                id="zone_order"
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
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-brand-gold"
            />
            <span>مفعّلة لاستقبال التوصيل</span>
          </label>
          <div className="flex gap-2">
            <button type="submit" data-testid="save-zone-btn" className="btn-gold flex-1 py-2.5 text-xs">
              <Plus className="h-4 w-4" />
              <span>{editingId ? 'حفظ التعديل' : 'إضافة المنطقة'}</span>
            </button>
            {editingId && (
              <button type="button" onClick={reset} className="btn-ghost py-2.5 text-xs">
                إلغاء
              </button>
            )}
          </div>
        </form>

        <div className="card-luxury space-y-3 p-5 lg:col-span-7">
          <h2 className="text-base font-extrabold text-brand-ivory">المناطق المسجلة ({zones.length})</h2>
          {zones.map((z) => (
            <div
              key={z.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-orange-100 bg-brand-surface/70 p-4 text-xs"
            >
              <div>
                <div className="flex items-center gap-2">
                  <strong className="text-sm text-brand-ivory">{z.name}</strong>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      z.is_active
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {z.is_active ? 'مفعّلة' : 'متوقفة'}
                  </span>
                </div>
                <div className="mt-1 text-brand-muted">
                  الرسوم: <strong className="text-brand-gold-dark">{z.fee}</strong> • الحد الأدنى:{' '}
                  {z.minimum_order} • الوقت: {z.estimated_minutes} د
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => toggleActive(z)}
                  className="btn-ghost px-3 py-1.5 text-[11px]"
                >
                  {z.is_active ? 'إيقاف' : 'تفعيل'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(z.id);
                    setName(z.name);
                    setFee(String(z.fee));
                    setMinimumOrder(String(z.minimum_order));
                    setEstimatedMinutes(String(z.estimated_minutes));
                    setIsActive(z.is_active);
                    setSortOrder(String(z.sort_order));
                  }}
                  className="rounded-lg border border-orange-200 bg-white p-2 text-brand-ivory"
                  title="تعديل"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(z)}
                  className="rounded-lg border border-rose-200 bg-rose-50 p-2 text-rose-600"
                  title="حذف"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="تأكيد حذف المنطقة"
        message={`هل تريد حذف منطقة التوصيل "${deleteTarget?.name ?? ''}"؟`}
        confirmLabel="حذف"
        destructive
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
