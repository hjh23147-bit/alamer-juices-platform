'use client';

import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Plus, Star, Trash2 } from 'lucide-react';
import { ConfirmModal } from '@/components/shared/ConfirmModal';
import { apiFetch } from '@/lib/client/api';
import { type WhatsAppContact } from '@/services/settings.service';

export default function AdminContactsPage() {
  const [contacts, setContacts] = useState<WhatsAppContact[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [label, setLabel] = useState('');
  const [phoneE164, setPhoneE164] = useState('+967');
  const [isActive, setIsActive] = useState(true);
  const [isDefault, setIsDefault] = useState(false);
  const [sortOrder, setSortOrder] = useState('3');
  const [deleteTarget, setDeleteTarget] = useState<WhatsAppContact | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await apiFetch<{ contacts: WhatsAppContact[] }>('/api/admin/whatsapp-contacts');
      setContacts(data.contacts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر جلب أرقام واتساب.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const activeCount = contacts.filter((c) => c.is_active).length;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await apiFetch('/api/admin/whatsapp-contacts', {
        method: 'POST',
        body: JSON.stringify({
          label: label.trim(),
          phone_e164: phoneE164.trim(),
          is_active: isActive,
          is_default: isDefault,
          sort_order: Number(sortOrder) || 0,
        }),
      });
      setLabel('');
      setPhoneE164('+967');
      setIsDefault(false);
      setMessage('تمت إضافة رقم واتساب بنجاح.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إضافة الرقم.');
    }
  };

  const toggleActive = async (c: WhatsAppContact) => {
    setError(null);
    try {
      await apiFetch(`/api/admin/whatsapp-contacts/${c.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: !c.is_active }),
      });
      setMessage(c.is_active ? `تم تعطيل الرقم ${c.phone_e164}.` : `تم تفعيل الرقم ${c.phone_e164}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحديث الحالة.');
    }
  };

  const setAsDefault = async (c: WhatsAppContact) => {
    setError(null);
    try {
      await apiFetch(`/api/admin/whatsapp-contacts/${c.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: true, is_default: true }),
      });
      setMessage(`تم تعيين ${c.phone_e164} كرقم افتراضي.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تعيين الرقم الافتراضي.');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/api/admin/whatsapp-contacts/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      setMessage('تم حذف الرقم.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر الحذف.');
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-brand-ivory">إدارة أرقام واتساب</h1>
        <p className="mt-1 text-xs text-brand-muted">
          التحكم الكامل بالأرقام النشطة والرقم الافتراضي. تعطيل أي رقم يخفيه فوراً من صفحة تأكيد الطلب وصفحة الاتصال دون تعديل الكود.
        </p>
      </div>

      {activeCount === 0 && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-bold text-rose-800">
          <AlertTriangle className="h-5 w-5 shrink-0 text-rose-600" />
          <span>تحذير: لا يوجد أي رقم واتساب نشط! لن يظهر للعملاء أي زر لإرسال الطلبات.</span>
        </div>
      )}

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
        <div className="card-luxury space-y-3 p-5 lg:col-span-7">
          <h2 className="text-base font-extrabold text-brand-gold">الأرقام المسجلة ({contacts.length})</h2>
          {contacts.map((c) => (
            <div
              key={c.id}
              data-testid={`wa-contact-row-${c.phone_e164}`}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-orange-100 bg-brand-surface/70 p-4 text-xs"
            >
              <div>
                <div className="flex items-center gap-2">
                  <strong className="text-sm text-brand-ivory">{c.label}</strong>
                  {c.is_default && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand-gold px-2 py-0.5 text-[10px] font-bold text-white">
                      <Star className="h-3 w-3" />
                      افتراضي
                    </span>
                  )}
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      c.is_active
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {c.is_active ? 'نشط' : 'معطّل'}
                  </span>
                </div>
                <div dir="ltr" className="mt-1 text-end font-mono text-sm font-bold text-emerald-700">
                  {c.phone_e164}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  data-testid={`toggle-wa-${c.phone_e164}`}
                  onClick={() => toggleActive(c)}
                  className="btn-ghost px-3 py-1.5 text-[11px]"
                >
                  {c.is_active ? 'تعطيل' : 'تفعيل'}
                </button>
                {!c.is_default && (
                  <button
                    type="button"
                    onClick={() => setAsDefault(c)}
                    className="btn-outline-gold px-3 py-1.5 text-[11px]"
                  >
                    تعيين افتراضي
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDeleteTarget(c)}
                  className="rounded-lg border border-rose-200 bg-rose-50 p-2 text-rose-600"
                  aria-label="حذف"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={handleAdd} className="card-luxury h-fit space-y-3.5 p-5 lg:col-span-5">
          <h2 className="text-base font-extrabold text-brand-gold">إضافة رقم واتساب جديد</h2>
          <div>
            <label className="mb-1 block text-xs font-bold">الاسم الظاهر *</label>
            <input
              required
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="مثال: واتساب 3 – الطلبات السريعة"
              className="input-luxury text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">الرقم بصيغة E.164 *</label>
            <input
              dir="ltr"
              required
              value={phoneE164}
              onChange={(e) => setPhoneE164(e.target.value)}
              placeholder="+96777xxxxxxx"
              className="input-luxury text-end font-mono text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">ترتيب العرض</label>
            <input
              type="number"
              min={0}
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className="input-luxury text-xs"
            />
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-bold">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-brand-gold"
            />
            <span>نشط فوراً</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-bold">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="h-4 w-4 accent-brand-gold"
            />
            <span>تعيين كرقم افتراضي</span>
          </label>
          <button type="submit" className="btn-gold w-full justify-center py-2.5 text-xs">
            <Plus className="h-4 w-4" />
            <span>إضافة الرقم</span>
          </button>
        </form>
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="حذف رقم واتساب"
        message={`هل تريد حذف الرقم ${deleteTarget?.phone_e164 ?? ''}؟`}
        confirmLabel="حذف"
        destructive
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
