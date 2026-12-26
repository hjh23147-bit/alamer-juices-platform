'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  Receipt,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { apiFetch } from '@/lib/client/api';
import {
  formatCurrency,
  formatDateTimeAden,
  ORDER_STATUS_META,
  type OrderStatus,
} from '@/lib/utils/arabic';
import { type AdminOrderListItem } from '@/services/orders.service';

type QueueTab =
  | 'active'
  | 'pending'
  | 'in_review'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'paid'
  | 'completed'
  | 'cancelled'
  | 'all';

const TABS: Array<{ id: QueueTab; label: string }> = [
  { id: 'active', label: 'الطلبات النشطة' },
  { id: 'pending', label: 'طلبات جديدة' },
  { id: 'in_review', label: 'قيد المراجعة' },
  { id: 'confirmed', label: 'تم التأكيد' },
  { id: 'preparing', label: 'قيد التجهيز' },
  { id: 'ready', label: 'جاهز للاستلام' },
  { id: 'paid', label: 'تم التحصيل' },
  { id: 'completed', label: 'مكتمل' },
  { id: 'cancelled', label: 'ملغي' },
  { id: 'all', label: 'الكل' },
];

const PAYMENT_OPTIONS = [
  { id: 'cash', label: 'نقداً عند الكاشير' },
  { id: 'cash_on_delivery', label: 'الدفع نقداً عند الاستلام' },
  { id: 'transfer', label: 'تحويل بنكي / صرافة' },
  { id: 'wallet', label: 'محفظة إلكترونية' },
];

const ACTIVE_STATUSES = new Set<OrderStatus>([
  'awaiting_whatsapp',
  'new',
  'in_review',
  'confirmed',
  'preparing',
  'ready',
  'out_for_delivery',
]);

export default function CashierPage() {
  const [orders, setOrders] = useState<AdminOrderListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<QueueTab>('active');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Invoice confirmation modal state
  const [invoiceTarget, setInvoiceTarget] = useState<AdminOrderListItem | null>(null);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [collectedAmount, setCollectedAmount] = useState('');
  const [paymentNote, setPaymentNote] = useState('');
  const [issuingInvoice, setIssuingInvoice] = useState(false);

  const loadOrders = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ limit: '100' });
      if (search.trim()) qs.set('search', search.trim());
      const data = await apiFetch<{ orders: AdminOrderListItem[]; total: number }>(
        `/api/admin/orders?${qs.toString()}`
      );
      setOrders(data.orders);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل طلبات الكاشير.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => {
      loadOrders(true);
    }, 15000);
    return () => clearInterval(timer);
  }, [autoRefresh, loadOrders]);

  const counts = useMemo(() => {
    let pending = 0;
    let preparing = 0;
    let ready = 0;
    let paid = 0;
    for (const o of orders) {
      if (o.status === 'awaiting_whatsapp' || o.status === 'new') pending += 1;
      if (o.status === 'preparing') preparing += 1;
      if (o.status === 'ready') ready += 1;
      if (o.payment_status === 'paid' || o.status === 'paid' || o.status === 'completed') paid += 1;
    }
    return { pending, preparing, ready, paid };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (tab === 'all') return true;
      if (tab === 'active') return ACTIVE_STATUSES.has(o.status);
      if (tab === 'pending') return o.status === 'awaiting_whatsapp' || o.status === 'new';
      if (tab === 'paid') return o.status === 'paid' || o.payment_status === 'paid';
      return o.status === tab;
    });
  }, [orders, tab]);

  const updateOrderStatus = async (orderId: string, nextStatus: OrderStatus, note?: string) => {
    setBusyId(orderId);
    setError(null);
    setMessage(null);
    try {
      await apiFetch(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus, note: note ?? null }),
      });
      setMessage(`تم تحديث حالة الطلب إلى «${ORDER_STATUS_META[nextStatus]?.labelAr ?? nextStatus}».`);
      await loadOrders(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحديث حالة الطلب.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoiceTarget) return;
    setIssuingInvoice(true);
    setError(null);
    setMessage(null);
    try {
      const chosen = PAYMENT_OPTIONS.find((p) => p.id === paymentMethod) ?? PAYMENT_OPTIONS[0]!;
      const parsedCollected =
        collectedAmount.trim() !== '' && Number.isFinite(Number(collectedAmount))
          ? Number(collectedAmount)
          : invoiceTarget.grand_total;
      const res = await apiFetch<{
        order: { public_order_number: string; invoice_number: string | null };
        invoiceNumber: string;
        alreadyInvoiced: boolean;
      }>(`/api/admin/orders/${invoiceTarget.id}/invoice`, {
        method: 'POST',
        body: JSON.stringify({
          payment_method: chosen.label,
          collected_amount: parsedCollected,
          notes: paymentNote.trim() || null,
        }),
      });

      setMessage(
        res.alreadyInvoiced
          ? `الطلب محوّل مسبقاً إلى الفاتورة رقم ${res.order.invoice_number}.`
          : `تم تأكيد التحصيل وإصدار فاتورة البيع المعتمدة رقم ${res.order.invoice_number} للطلب ${res.order.public_order_number}.`
      );
      setInvoiceTarget(null);
      setPaymentNote('');
      await loadOrders(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إصدار فاتورة البيع.');
    } finally {
      setIssuingInvoice(false);
    }
  };

  return (
    <div data-testid="cashier-screen" className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-gold-light to-brand-gold-dark text-white shadow-sm">
            <Receipt className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-brand-ivory">لوحة استقبال الطلبات — الكاشير</h1>
            <p className="mt-0.5 text-xs text-brand-muted">
              مراجعة الطلبات الواردة، متابعة التجهيز، وتأكيد التحصيل لتحويل الطلب إلى فاتورة بيع معتمدة.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-orange-200 bg-white px-3 py-2 text-xs font-bold text-brand-ivory">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="h-4 w-4 accent-brand-gold"
            />
            <span>تحديث تلقائي (15ث)</span>
          </label>
          <button
            type="button"
            onClick={() => loadOrders()}
            className="btn-outline-gold py-2 text-xs"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span>تحديث الآن</span>
          </button>
        </div>
      </div>

      {/* Live Counter Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="card-luxury border-amber-200 bg-amber-50/70 p-4">
          <div className="text-xs font-bold text-amber-800">طلبات جديدة / بانتظار الكاشير</div>
          <div className="mt-1 text-2xl font-extrabold text-amber-900">{counts.pending}</div>
        </div>
        <div className="card-luxury border-indigo-200 bg-indigo-50/70 p-4">
          <div className="text-xs font-bold text-indigo-800">قيد التجهيز</div>
          <div className="mt-1 text-2xl font-extrabold text-indigo-900">{counts.preparing}</div>
        </div>
        <div className="card-luxury border-teal-200 bg-teal-50/70 p-4">
          <div className="text-xs font-bold text-teal-800">جاهز للاستلام</div>
          <div className="mt-1 text-2xl font-extrabold text-teal-900">{counts.ready}</div>
        </div>
        <div className="card-luxury border-emerald-200 bg-emerald-50/70 p-4">
          <div className="text-xs font-bold text-emerald-800">فواتير محصّلة / مكتملة</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-900">{counts.paid}</div>
        </div>
      </div>

      {/* Policy reminder */}
      <div className="rounded-2xl border border-orange-200 bg-brand-surface px-4 py-3 text-xs font-semibold text-brand-ivory">
        <strong>قاعدة الكاشير:</strong> رسالة واتساب وحدها لا تُعد إثباتاً للدفع. لا يُسجَّل الطلب مدفوعاً
        ولا تصدر له فاتورة بيع معتمدة إلا بعد استلام المبلغ وتأكيد التحصيل من هذه الشاشة.
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-bold text-rose-800">
          {error}
        </div>
      )}
      {message && (
        <div
          data-testid="cashier-feedback"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-bold text-emerald-800"
        >
          {message}
        </div>
      )}

      {/* Search & Status Tabs */}
      <div className="card-luxury space-y-3 p-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute right-3 top-3.5 h-4 w-4 text-brand-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث برقم الطلب، رقم الفاتورة، اسم العميل، الهاتف..."
            className="input-luxury pr-9 text-xs"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                tab === t.id
                  ? 'bg-brand-gold text-white shadow-sm'
                  : 'border border-orange-200 bg-brand-surface/70 text-brand-ivory hover:bg-brand-surface'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Incoming Orders Cards */}
      {loading ? (
        <div className="card-luxury p-10 text-center text-sm text-brand-muted">
          جاري تحميل الطلبات الواردة...
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="card-luxury p-10 text-center text-sm text-brand-muted">
          لا توجد طلبات في هذا التبويب حالياً.
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {filteredOrders.map((ord) => {
            const meta = ORDER_STATUS_META[ord.status];
            const isPaid = ord.payment_status === 'paid' || Boolean(ord.invoice_number);
            const isBusy = busyId === ord.id;

            return (
              <article
                key={ord.id}
                data-testid={`cashier-order-card-${ord.public_order_number}`}
                className="card-luxury flex flex-col justify-between gap-4 p-5"
              >
                <div className="space-y-3">
                  {/* Top row */}
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-orange-100 pb-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          dir="ltr"
                          className="font-mono text-base font-extrabold text-brand-gold-dark"
                        >
                          {ord.public_order_number}
                        </span>
                        {ord.invoice_number && (
                          <span
                            dir="ltr"
                            data-testid={`cashier-invoice-badge-${ord.public_order_number}`}
                            className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-emerald-800"
                          >
                            <FileCheck2 className="h-3.5 w-3.5" />
                            {ord.invoice_number}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 inline-flex items-center gap-1 text-[11px] text-brand-muted">
                        <Clock className="h-3.5 w-3.5" />
                        <span>وقت الوصول: {formatDateTimeAden(ord.created_at)}</span>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                          meta?.badgeClass ?? ''
                        }`}
                      >
                        {meta?.labelAr ?? ord.status}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isPaid
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {isPaid ? 'تم التحصيل' : 'غير محصّل بعد'}
                      </span>
                    </div>
                  </div>

                  {/* Customer Info */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="text-brand-muted">العميل: </span>
                      <strong className="text-brand-ivory">{ord.customer_name_snapshot}</strong>
                      <span className="mx-1.5 text-orange-300">|</span>
                      <span dir="ltr" className="font-mono font-bold text-brand-muted">
                        {ord.customer_phone_snapshot}
                      </span>
                    </div>
                    <span className="rounded-lg bg-brand-surface px-2.5 py-1 text-[11px] font-bold text-brand-ivory">
                      {ord.fulfillment_method === 'delivery'
                        ? `توصيل — ${ord.delivery_zone_name_snapshot ?? ''}`
                        : 'استلام من المحل'}
                    </span>
                  </div>

                  {/* Items Preview */}
                  <div className="rounded-xl border border-orange-100 bg-brand-surface/70 p-3">
                    <div className="mb-1.5 text-[11px] font-bold text-brand-muted">
                      الأصناف والكميات ({ord.item_count}):
                    </div>
                    <ul className="space-y-1 text-xs">
                      {(ord.items_preview ?? []).map((item, idx) => (
                        <li key={idx} className="flex items-center justify-between gap-2">
                          <span className="font-bold text-brand-ivory">
                            {item.item_code ? (
                              <span dir="ltr" className="me-1.5 font-mono text-[11px] text-brand-gold-dark">
                                #{item.item_code}
                              </span>
                            ) : null}
                            {item.name}
                          </span>
                          <span className="shrink-0 rounded-md bg-white px-2 py-0.5 font-mono text-[11px] font-extrabold text-brand-ivory">
                            {item.pricing_mode === 'by_gram'
                              ? `${item.weight_grams ?? 500} جم (يُسعّر عند السداد)`
                              : item.pricing_mode === 'cashier_priced'
                              ? `× ${item.quantity} (يُسعّر عند السداد)`
                              : `× ${item.quantity}`}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Total */}
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-bold text-brand-muted">إجمالي الطلب</span>
                    <span className="text-lg font-extrabold text-brand-gold-dark">
                      {formatCurrency(ord.grand_total, { code: ord.currency })}
                    </span>
                  </div>
                </div>

                {/* Cashier Action Buttons */}
                <div className="space-y-2 border-t border-orange-100 pt-3">
                  <div className="flex flex-wrap gap-1.5">
                    {ord.status !== 'in_review' && ord.status !== 'cancelled' && ord.status !== 'completed' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => updateOrderStatus(ord.id, 'in_review', 'قيد المراجعة من الكاشير')}
                        className="rounded-xl border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-[11px] font-bold text-sky-800 hover:bg-sky-100"
                      >
                        قيد المراجعة
                      </button>
                    )}
                    {ord.status !== 'confirmed' && ord.status !== 'cancelled' && ord.status !== 'completed' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => updateOrderStatus(ord.id, 'confirmed', 'تم تأكيد الطلب من الكاشير')}
                        className="rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] font-bold text-blue-800 hover:bg-blue-100"
                      >
                        تم التأكيد
                      </button>
                    )}
                    {ord.status !== 'preparing' && ord.status !== 'cancelled' && ord.status !== 'completed' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => updateOrderStatus(ord.id, 'preparing')}
                        className="rounded-xl border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-[11px] font-bold text-indigo-800 hover:bg-indigo-100"
                      >
                        قيد التجهيز
                      </button>
                    )}
                    {ord.status !== 'ready' && ord.status !== 'cancelled' && ord.status !== 'completed' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => updateOrderStatus(ord.id, 'ready')}
                        className="rounded-xl border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-[11px] font-bold text-teal-800 hover:bg-teal-100"
                      >
                        جاهز للاستلام
                      </button>
                    )}
                    {isPaid && ord.status !== 'completed' && ord.status !== 'cancelled' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => updateOrderStatus(ord.id, 'completed', 'تم التسليم والإغلاق')}
                        className="rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
                      >
                        إكمال الطلب
                      </button>
                    )}
                    {ord.status !== 'cancelled' && ord.status !== 'completed' && !isPaid && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => updateOrderStatus(ord.id, 'cancelled', 'ملغي من شاشة الكاشير')}
                        className="rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                      >
                        إلغاء
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {!isPaid && ord.status !== 'cancelled' && (
                      <button
                        type="button"
                        data-testid={`convert-invoice-btn-${ord.public_order_number}`}
                        onClick={() => {
                          setInvoiceTarget(ord);
                          setPaymentMethod('cash');
                          setCollectedAmount(String(ord.grand_total));
                          setPaymentNote('');
                        }}
                        className="btn-gold flex-1 justify-center py-2 text-xs"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>تحويل إلى فاتورة بيع معتمدة</span>
                      </button>
                    )}

                    <Link
                      href={`/admin/orders/${ord.id}`}
                      className="btn-outline-gold justify-center px-3.5 py-2 text-xs"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>{isPaid ? 'عرض / طباعة الفاتورة' : 'التفاصيل'}</span>
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Confirm Payment & Convert to Sales Invoice Modal */}
      {invoiceTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="invoice-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
        >
          <form
            onSubmit={handleConfirmInvoice}
            className="card-luxury w-full max-w-md space-y-4 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 id="invoice-modal-title" className="text-lg font-extrabold text-brand-ivory">
                  تأكيد التحصيل وإصدار فاتورة بيع
                </h2>
                <p className="mt-1 text-xs text-brand-muted">
                  الطلب رقم <strong dir="ltr">{invoiceTarget.public_order_number}</strong> — العميل:{' '}
                  <strong>{invoiceTarget.customer_name_snapshot}</strong>
                </p>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setInvoiceTarget(null)}
                className="rounded-lg p-1 text-brand-muted hover:text-brand-ivory"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
              <label
                htmlFor="cashier_collected_amount"
                className="block text-center text-xs font-bold text-emerald-800"
              >
                المبلغ النهائي المحصّل ({invoiceTarget.currency}) — عدّله بعد احتساب أصناف الجرام إن وجدت
              </label>
              <input
                id="cashier_collected_amount"
                type="number"
                min={0}
                step="any"
                required
                value={collectedAmount}
                onChange={(e) => setCollectedAmount(e.target.value)}
                className="input-luxury text-center font-mono text-xl font-extrabold text-emerald-900"
              />
            </div>

            <div>
              <label htmlFor="cashier_pay_method" className="mb-1.5 block text-xs font-bold">
                طريقة التحصيل الفعلية *
              </label>
              <select
                id="cashier_pay_method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="input-luxury text-xs"
              >
                {PAYMENT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="cashier_pay_note" className="mb-1.5 block text-xs font-bold">
                ملاحظة التحصيل / رقم المرجع (اختياري)
              </label>
              <input
                id="cashier_pay_note"
                type="text"
                value={paymentNote}
                onChange={(e) => setPaymentNote(e.target.value)}
                placeholder="مثال: تم استلام المبلغ نقداً لدى الكاشير"
                className="input-luxury text-xs"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setInvoiceTarget(null)}
                className="btn-ghost px-4 py-2 text-xs"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={issuingInvoice}
                data-testid="confirm-issue-invoice-btn"
                className="btn-gold px-5 py-2.5 text-xs"
              >
                <FileCheck2 className="h-4 w-4" />
                <span>{issuingInvoice ? 'جاري إصدار الفاتورة...' : 'تأكيد التحصيل وإصدار الفاتورة'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
