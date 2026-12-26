'use client';

import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, FileCheck2, Printer, Save } from 'lucide-react';
import { apiFetch } from '@/lib/client/api';
import {
  formatCurrency,
  formatDateTimeAden,
  ORDER_STATUSES,
  ORDER_STATUS_META,
  type OrderStatus,
} from '@/lib/utils/arabic';
import { type OrderDetailRecord } from '@/services/orders.service';

export default function AdminOrderDetailPage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(props.params);
  const [order, setOrder] = useState<OrderDetailRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [nextStatus, setNextStatus] = useState<OrderStatus>('awaiting_whatsapp');
  const [statusNote, setStatusNote] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [invoiceMethod, setInvoiceMethod] = useState('cash');
  const [invoiceCollectedAmount, setInvoiceCollectedAmount] = useState('');
  const [invoiceNote, setInvoiceNote] = useState('');
  const [saving, setSaving] = useState(false);

  const loadOrder = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch<{ order: OrderDetailRecord }>(`/api/admin/orders/${id}`);
      setOrder(data.order);
      setNextStatus(data.order.status);
      setInternalNotes(data.order.internal_notes ?? '');
      setInvoiceCollectedAmount(String(data.order.grand_total));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل تفاصيل الطلب.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const handleStatusUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const data = await apiFetch<{ order: OrderDetailRecord }>(`/api/admin/orders/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus, note: statusNote.trim() || null }),
      });
      setOrder(data.order);
      setStatusNote('');
      setMessage('تم تحديث حالة الطلب وتسجيل التغيير في السجل.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحديث الحالة.');
    } finally {
      setSaving(false);
    }
  };

  const handleNotesSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const data = await apiFetch<{ order: OrderDetailRecord }>(`/api/admin/orders/${id}/notes`, {
        method: 'PATCH',
        body: JSON.stringify({ internal_notes: internalNotes }),
      });
      setOrder(data.order);
      setMessage('تم حفظ الملاحظات الداخلية بنجاح.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ الملاحظات.');
    } finally {
      setSaving(false);
    }
  };

  const handleConvertToInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const methodLabels: Record<string, string> = {
        cash: 'نقداً عند الكاشير',
        cash_on_delivery: 'الدفع نقداً عند الاستلام',
        transfer: 'تحويل بنكي / صرافة',
        wallet: 'محفظة إلكترونية',
      };
      const parsedAmount =
        invoiceCollectedAmount.trim() !== '' && Number.isFinite(Number(invoiceCollectedAmount))
          ? Number(invoiceCollectedAmount)
          : order.grand_total;
      const data = await apiFetch<{
        order: OrderDetailRecord;
        invoiceNumber: string;
        alreadyInvoiced: boolean;
      }>(`/api/admin/orders/${id}/invoice`, {
        method: 'POST',
        body: JSON.stringify({
          payment_method: methodLabels[invoiceMethod] ?? 'نقداً',
          collected_amount: parsedAmount,
          notes: invoiceNote.trim() || null,
        }),
      });
      setOrder(data.order);
      setNextStatus(data.order.status);
      setInvoiceNote('');
      setMessage(
        data.alreadyInvoiced
          ? `الفاتورة صادرة مسبقاً برقم ${data.order.invoice_number}.`
          : `تم تأكيد التحصيل وإصدار فاتورة البيع المعتمدة رقم ${data.order.invoice_number}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إصدار فاتورة البيع.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="py-10 text-center text-sm text-brand-muted">جاري تحميل الطلب...</p>;
  }

  if (!order) {
    return (
      <div className="card-luxury p-8 text-center">
        <p className="text-sm text-rose-300">{error || 'الطلب غير موجود.'}</p>
        <Link href="/admin/orders" className="btn-outline-gold mt-4 text-xs">
          العودة لقائمة الطلبات
        </Link>
      </div>
    );
  }

  const meta = ORDER_STATUS_META[order.status];

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin/orders"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-gold hover:underline"
        >
          <ArrowRight className="h-4 w-4" />
          <span>العودة للطلبات</span>
        </Link>

        <button
          type="button"
          onClick={() => window.print()}
          className="btn-outline-gold py-2 text-xs"
        >
          <Printer className="h-4 w-4" />
          <span>{order.invoice_number ? 'طباعة فاتورة البيع المعتمدة' : 'طباعة ملخص الطلب'}</span>
        </button>
      </div>

      {error && (
        <div className="no-print rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-bold text-rose-800">
          {error}
        </div>
      )}
      {message && (
        <div
          data-testid="order-update-success"
          className="no-print rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-bold text-emerald-800"
        >
          {message}
        </div>
      )}

      {/* Printable Order Header & Details */}
      <div className="card-luxury space-y-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-orange-100 pb-4">
          <div>
            <h1 className="text-xl font-extrabold text-brand-ivory">
              {order.invoice_number ? 'فاتورة بيع معتمدة — ' : 'طلب رقم '}
              <span dir="ltr" className="font-mono text-brand-gold">
                {order.public_order_number}
              </span>
            </h1>
            {order.invoice_number && (
              <div
                data-testid="order-invoice-number"
                className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-0.5 text-xs font-extrabold text-emerald-800"
              >
                <FileCheck2 className="h-3.5 w-3.5" />
                <span>رقم الفاتورة:</span>
                <span dir="ltr" className="font-mono">
                  {order.invoice_number}
                </span>
              </div>
            )}
            <p className="mt-1 text-xs text-brand-muted">
              تاريخ الإنشاء: {formatDateTimeAden(order.created_at)}
              {order.invoiced_at ? ` • تاريخ التحصيل: ${formatDateTimeAden(order.invoiced_at)}` : ''}
            </p>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <span
              data-testid="admin-order-current-status"
              className={`rounded-full border px-3 py-1 text-xs font-bold ${meta?.badgeClass ?? ''}`}
            >
              {meta?.labelAr ?? order.status}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                order.payment_status === 'paid'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-900'
              }`}
            >
              {order.payment_status === 'paid'
                ? 'تم التحصيل المالي'
                : 'غير محصّل (بانتظار تأكيد الكاشير)'}
            </span>
          </div>
        </div>

        <div className="grid gap-4 text-xs sm:grid-cols-2">
          <div className="space-y-1.5 rounded-xl border border-orange-100 bg-brand-surface p-4">
            <h2 className="font-extrabold text-brand-gold-dark">بيانات العميل</h2>
            <div>الاسم: <strong>{order.customer_name_snapshot}</strong></div>
            <div>الهاتف: <strong dir="ltr">{order.customer_phone_snapshot}</strong></div>
            <div>وسيلة الدفع: <strong>{order.payment_method_label}</strong></div>
          </div>

          <div className="space-y-1.5 rounded-xl border border-orange-100 bg-brand-surface p-4">
            <h2 className="font-extrabold text-brand-gold-dark">الاستلام / التوصيل</h2>
            <div>
              الطريقة:{' '}
              <strong>{order.fulfillment_method === 'delivery' ? 'توصيل' : 'استلام من المحل'}</strong>
            </div>
            {order.delivery_zone_name_snapshot && (
              <div>المنطقة: <strong>{order.delivery_zone_name_snapshot}</strong></div>
            )}
            {order.address_snapshot && <div>العنوان: <strong>{order.address_snapshot}</strong></div>}
            {order.customer_notes && (
              <div>ملاحظات العميل: <strong>{order.customer_notes}</strong></div>
            )}
          </div>
        </div>

        {/* Items table */}
        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs">
            <thead className="border-b border-orange-100 text-brand-muted">
              <tr>
                <th className="py-2 text-start">الصنف (نسخة محفوظة وقت الطلب)</th>
                <th className="py-2 text-start">سعر الوحدة</th>
                <th className="py-2 text-start">الكمية</th>
                <th className="py-2 text-start">الإجمالي</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-orange-100">
              {order.items.map((item) => (
                <tr key={item.id}>
                  <td className="py-3">
                    <div className="flex flex-wrap items-center gap-2 font-bold text-brand-ivory">
                      <span>{item.product_name_snapshot}</span>
                      {item.item_code_snapshot && (
                        <span
                          dir="ltr"
                          className="rounded-full border border-orange-200 bg-brand-surface px-2 py-0.5 font-mono text-[10px] font-bold text-brand-muted"
                        >
                          #{item.item_code_snapshot}
                        </span>
                      )}
                    </div>
                    {item.variant_name_snapshot && (
                      <div className="text-brand-gold">الحجم: {item.variant_name_snapshot}</div>
                    )}
                    {item.addons.length > 0 && (
                      <div className="text-brand-muted">
                        إضافات:{' '}
                        {item.addons
                          .map((a) => `${a.addon_name_snapshot} (${a.addon_price_snapshot})`)
                          .join('، ')}
                      </div>
                    )}
                    {item.notes && <div className="text-brand-muted">ملاحظة: {item.notes}</div>}
                  </td>
                  <td className="py-3">
                    {item.pricing_mode_snapshot === 'by_gram' ||
                    item.pricing_mode_snapshot === 'cashier_priced' ? (
                      <span className="font-bold text-amber-800">يُحتسب عند الكاشير</span>
                    ) : (
                      formatCurrency(item.unit_price_snapshot, { code: order.currency })
                    )}
                  </td>
                  <td className="py-3 font-bold">
                    {item.pricing_mode_snapshot === 'by_gram'
                      ? `${item.weight_grams ?? 500} جم`
                      : item.quantity}
                  </td>
                  <td className="py-3 font-bold">
                    {item.pricing_mode_snapshot === 'by_gram' ||
                    item.pricing_mode_snapshot === 'cashier_priced' ? (
                      <span className="text-amber-800">عند السداد</span>
                    ) : (
                      formatCurrency(item.line_total, { code: order.currency })
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="ms-auto max-w-xs space-y-1.5 border-t border-orange-100 pt-4 text-xs">
          <div className="flex justify-between text-brand-muted">
            <span>المجموع الفرعي</span>
            <span>{formatCurrency(order.subtotal, { code: order.currency })}</span>
          </div>
          <div className="flex justify-between font-bold text-emerald-700">
            <span>الخصم</span>
            <span>- {formatCurrency(order.discount_total, { code: order.currency })}</span>
          </div>
          <div className="flex justify-between text-brand-muted">
            <span>رسوم التوصيل</span>
            <span>{formatCurrency(order.delivery_fee, { code: order.currency })}</span>
          </div>
          <div className="flex justify-between pt-2 text-base font-extrabold text-brand-gold-dark">
            <span>الإجمالي النهائي</span>
            <span>{formatCurrency(order.grand_total, { code: order.currency })}</span>
          </div>
        </div>
      </div>

      {/* Cashier Payment Collection & Sales Invoice Conversion (Non-print) */}
      {order.payment_status !== 'paid' && order.status !== 'cancelled' && (
        <form
          onSubmit={handleConvertToInvoice}
          className="no-print card-luxury space-y-4 border-emerald-200 bg-emerald-50/40 p-5"
        >
          <div className="flex items-center gap-2">
            <FileCheck2 className="h-5 w-5 text-emerald-700" />
            <div>
              <h2 className="text-base font-extrabold text-emerald-900">
                تحويل الطلب إلى فاتورة بيع معتمدة (الكاشير)
              </h2>
              <p className="text-xs text-emerald-800">
                لا يُعد الطلب مدفوعاً بمجرد إرسال رسالة واتساب. أكّد وسيلة التحصيل الفعلي لإصدار رقم
                فاتورة رسمي وتسجيل الدفعة في جدول المدفوعات.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="detail_inv_method" className="mb-1 block text-xs font-bold">
                طريقة التحصيل الفعلي
              </label>
              <select
                id="detail_inv_method"
                value={invoiceMethod}
                onChange={(e) => setInvoiceMethod(e.target.value)}
                className="input-luxury text-xs"
              >
                <option value="cash">نقداً عند الكاشير</option>
                <option value="cash_on_delivery">الدفع نقداً عند الاستلام</option>
                <option value="transfer">تحويل بنكي / صرافة</option>
                <option value="wallet">محفظة إلكترونية</option>
              </select>
            </div>
            <div>
              <label htmlFor="detail_inv_amount" className="mb-1 block text-xs font-bold">
                المبلغ النهائي المحصّل ({order.currency})
              </label>
              <input
                id="detail_inv_amount"
                type="number"
                min={0}
                step="any"
                value={invoiceCollectedAmount}
                onChange={(e) => setInvoiceCollectedAmount(e.target.value)}
                className="input-luxury font-mono text-xs font-bold"
              />
            </div>
            <div>
              <label htmlFor="detail_inv_note" className="mb-1 block text-xs font-bold">
                ملاحظة التحصيل (اختياري)
              </label>
              <input
                id="detail_inv_note"
                type="text"
                value={invoiceNote}
                onChange={(e) => setInvoiceNote(e.target.value)}
                placeholder="مثال: تم احتساب أصناف الجرام واستلام المبلغ"
                className="input-luxury text-xs"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            data-testid="detail-issue-invoice-btn"
            className="btn-gold py-2.5 text-xs"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>
              تأكيد التحصيل وإصدار الفاتورة ({formatCurrency(order.grand_total, { code: order.currency })})
            </span>
          </button>
        </form>
      )}

      {order.payments && order.payments.length > 0 && (
        <section className="card-luxury space-y-3 p-5">
          <h2 className="text-base font-extrabold text-emerald-800">سجل التحصيل والمدفوعات</h2>
          <div className="space-y-2">
            {order.payments.map((pay) => (
              <div
                key={pay.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/50 px-4 py-3 text-xs"
              >
                <div>
                  <span className="font-extrabold text-emerald-900">
                    {formatCurrency(pay.amount, { code: pay.currency })}
                  </span>
                  <span className="mx-2 text-emerald-400">•</span>
                  <span className="font-bold text-brand-ivory">{pay.payment_method}</span>
                  {pay.notes && <div className="mt-0.5 text-brand-muted">{pay.notes}</div>}
                </div>
                <div className="text-end text-[11px] text-brand-muted">
                  <div>الكاشير: {pay.collected_by_name || 'النظام'}</div>
                  <div>{formatDateTimeAden(pay.collected_at)}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Status Update & Internal Notes (Non-print) */}
      <div className="no-print grid gap-6 lg:grid-cols-2">
        <form onSubmit={handleStatusUpdate} className="card-luxury space-y-4 p-5">
          <h2 className="text-base font-extrabold text-brand-gold">تحديث حالة الطلب</h2>
          <div>
            <label htmlFor="order_status" className="mb-1.5 block text-xs font-bold">
              الحالة الجديدة
            </label>
            <select
              id="order_status"
              data-testid="order-status-select"
              value={nextStatus}
              onChange={(e) => setNextStatus(e.target.value as OrderStatus)}
              className="input-luxury text-xs"
            >
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {ORDER_STATUS_META[s]?.labelAr ?? s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="status_note" className="mb-1.5 block text-xs font-bold">
              ملاحظة على تغيير الحالة (اختياري)
            </label>
            <input
              id="status_note"
              type="text"
              value={statusNote}
              onChange={(e) => setStatusNote(e.target.value)}
              placeholder="مثال: تم تأكيد الطلب مع العميل عبر واتساب 1"
              className="input-luxury text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            data-testid="update-order-status-btn"
            className="btn-gold py-2.5 text-xs"
          >
            <Save className="h-4 w-4" />
            <span>حفظ الحالة الجديدة</span>
          </button>
        </form>

        <form onSubmit={handleNotesSave} className="card-luxury space-y-4 p-5">
          <h2 className="text-base font-extrabold text-brand-gold">
            ملاحظات داخلية (لا تظهر للعميل)
          </h2>
          <textarea
            rows={4}
            value={internalNotes}
            onChange={(e) => setInternalNotes(e.target.value)}
            placeholder="ملاحظات داخلية لفريق التجهيز أو التوصيل..."
            className="input-luxury text-xs"
          />
          <button type="submit" disabled={saving} className="btn-outline-gold py-2.5 text-xs">
            <Save className="h-4 w-4" />
            <span>حفظ الملاحظات الداخلية</span>
          </button>
        </form>
      </div>

      {/* Status History */}
      <section className="no-print card-luxury space-y-3 p-5">
        <h2 className="text-base font-extrabold text-brand-ivory">سجل تغييرات الحالة</h2>
        <div className="space-y-2.5" data-testid="order-status-history">
          {(order.status_history ?? []).map((entry) => (
            <div
              key={entry.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-orange-100 bg-brand-surface px-4 py-3 text-xs"
            >
              <div>
                <span className="font-bold text-brand-gold">
                  {ORDER_STATUS_META[entry.new_status]?.labelAr ?? entry.new_status}
                </span>
                {entry.old_status && (
                  <span className="ms-2 text-brand-muted">
                    (من: {ORDER_STATUS_META[entry.old_status]?.labelAr ?? entry.old_status})
                  </span>
                )}
                {entry.note && <div className="mt-1 text-brand-ivory">{entry.note}</div>}
              </div>
              <div className="text-end text-[11px] text-brand-muted">
                <div>بواسطة: {entry.changed_by_name || 'النظام'}</div>
                <div>{formatDateTimeAden(entry.created_at)}</div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
