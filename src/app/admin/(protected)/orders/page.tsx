'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Download, RefreshCw, Search } from 'lucide-react';
import { apiFetch } from '@/lib/client/api';
import {
  formatCurrency,
  formatDateTimeAden,
  ORDER_STATUSES,
  ORDER_STATUS_META,
} from '@/lib/utils/arabic';
import { type AdminOrderListItem } from '@/services/orders.service';
import { type WhatsAppContact } from '@/services/settings.service';

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<AdminOrderListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [contacts, setContacts] = useState<WhatsAppContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [fulfillment, setFulfillment] = useState('');
  const [whatsappContactId, setWhatsappContactId] = useState('');

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (status) qs.set('status', status);
      if (fulfillment) qs.set('fulfillment', fulfillment);
      if (whatsappContactId) qs.set('whatsappContactId', whatsappContactId);
      const data = await apiFetch<{ orders: AdminOrderListItem[]; total: number }>(
        `/api/admin/orders?${qs.toString()}`
      );
      setOrders(data.orders);
      setTotal(data.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل الطلبات.');
    } finally {
      setLoading(false);
    }
  }, [search, status, fulfillment, whatsappContactId]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    apiFetch<{ contacts: WhatsAppContact[] }>('/api/admin/whatsapp-contacts')
      .then((d) => setContacts(d.contacts))
      .catch(() => undefined);
  }, []);

  const exportUrl = `/api/admin/reports/export?${new URLSearchParams({
    ...(status ? { status } : {}),
    ...(fulfillment ? { fulfillment } : {}),
  }).toString()}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-ivory">إدارة الطلبات</h1>
          <p className="mt-1 text-xs text-brand-muted">إجمالي النتائج: {total} طلب</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={loadOrders} className="btn-ghost text-xs">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>
          <a href={exportUrl} className="btn-outline-gold py-2 text-xs">
            <Download className="h-4 w-4" />
            <span>تصدير CSV</span>
          </a>
        </div>
      </div>

      {/* Filters */}
      <div className="card-luxury grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute right-3 top-3.5 h-4 w-4 text-brand-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث برقم الطلب، الاسم، الهاتف..."
            className="input-luxury pr-9 text-xs"
          />
        </div>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="input-luxury text-xs"
        >
          <option value="">كل الحالات</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {ORDER_STATUS_META[s]?.labelAr ?? s}
            </option>
          ))}
        </select>

        <select
          value={fulfillment}
          onChange={(e) => setFulfillment(e.target.value)}
          className="input-luxury text-xs"
        >
          <option value="">التوصيل والاستلام</option>
          <option value="delivery">توصيل</option>
          <option value="pickup">استلام من المحل</option>
        </select>

        <select
          value={whatsappContactId}
          onChange={(e) => setWhatsappContactId(e.target.value)}
          className="input-luxury text-xs"
        >
          <option value="">كل أرقام واتساب</option>
          {contacts.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label} ({c.phone_e164})
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-bold text-rose-800">
          {error}
        </div>
      )}

      <div className="card-luxury overflow-x-auto p-4">
        {loading ? (
          <p className="py-8 text-center text-xs text-brand-muted">جاري التحميل...</p>
        ) : orders.length === 0 ? (
          <p className="py-8 text-center text-xs text-brand-muted">لا توجد طلبات مطابقة.</p>
        ) : (
          <table className="w-full min-w-[720px] text-start text-xs">
            <thead className="border-b border-orange-100 text-brand-muted">
              <tr>
                <th className="py-2.5 text-start">رقم الطلب / الفاتورة</th>
                <th className="py-2.5 text-start">التاريخ (عدن)</th>
                <th className="py-2.5 text-start">العميل</th>
                <th className="py-2.5 text-start">الاستلام</th>
                <th className="py-2.5 text-start">واتساب المختار</th>
                <th className="py-2.5 text-start">الإجمالي</th>
                <th className="py-2.5 text-start">الحالة</th>
                <th className="py-2.5 text-start">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-orange-50">
              {orders.map((ord) => {
                const meta = ORDER_STATUS_META[ord.status];
                return (
                  <tr key={ord.id} className="hover:bg-brand-surface/70">
                    <td className="py-3 font-mono font-bold text-brand-gold">
                      <div>{ord.public_order_number}</div>
                      {ord.invoice_number && (
                        <div className="mt-0.5 text-[10px] text-emerald-700">
                          {ord.invoice_number}
                        </div>
                      )}
                    </td>
                    <td className="py-3 text-brand-muted">{formatDateTimeAden(ord.created_at)}</td>
                    <td className="py-3">
                      <div className="font-bold text-brand-ivory">{ord.customer_name_snapshot}</div>
                      <div dir="ltr" className="text-end font-mono text-[11px] text-brand-muted">
                        {ord.customer_phone_snapshot}
                      </div>
                    </td>
                    <td className="py-3">
                      {ord.fulfillment_method === 'delivery'
                        ? `توصيل (${ord.delivery_zone_name_snapshot ?? ''})`
                        : 'استلام من المحل'}
                    </td>
                    <td className="py-3 text-brand-muted">
                      {ord.selected_whatsapp_label || 'لم يُفتح بعد'}
                    </td>
                    <td className="py-3 font-bold">
                      {formatCurrency(ord.grand_total, { code: ord.currency })}
                    </td>
                    <td className="py-3">
                      <span
                        className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                          meta?.badgeClass ?? ''
                        }`}
                      >
                        {meta?.labelAr ?? ord.status}
                      </span>
                    </td>
                    <td className="py-3">
                      <Link
                        href={`/admin/orders/${ord.id}`}
                        className="rounded-lg border border-brand-gold/40 px-2.5 py-1 font-bold text-brand-gold hover:bg-brand-gold/10"
                      >
                        التفاصيل
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
