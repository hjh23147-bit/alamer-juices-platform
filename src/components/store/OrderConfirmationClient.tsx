'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  MessageCircle,
  ShoppingBag,
} from 'lucide-react';
import { apiFetch } from '@/lib/client/api';
import { formatCurrency, formatDateTimeAden, ORDER_STATUS_META } from '@/lib/utils/arabic';
import { type PublicOrderConfirmationView } from '@/services/orders.service';

export function OrderConfirmationClient({ data }: { data: PublicOrderConfirmationView }) {
  const { order, whatsappTargets, whatsappMessage, currency } = data;
  const [copiedNum, setCopiedNum] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [selectedContactId, setSelectedContactId] = useState<string | null>(
    order.selected_whatsapp_contact_id
  );

  const statusMeta = ORDER_STATUS_META[order.status] ?? {
    labelAr: order.status,
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-300',
  };

  const copyText = async (text: string, type: 'num' | 'summary') => {
    try {
      await navigator.clipboard.writeText(text);
      if (type === 'num') {
        setCopiedNum(true);
        setTimeout(() => setCopiedNum(false), 2500);
      } else {
        setCopiedSummary(true);
        setTimeout(() => setCopiedSummary(false), 2500);
      }
    } catch {
      // clipboard blocked fallback
    }
  };

  const handleWhatsAppSelect = (contactId: string) => {
    setSelectedContactId(contactId);
    // Record selected WhatsApp channel on server without creating any new order
    apiFetch(`/api/orders/${encodeURIComponent(order.public_id)}/whatsapp-click`, {
      method: 'POST',
      skipCsrf: true,
      body: JSON.stringify({ contact_id: contactId }),
    }).catch(() => undefined);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 pt-6">
      {/* Header Status Card */}
      <div className="card-luxury space-y-4 border-brand-gold/40 p-6 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-gold/15 text-brand-gold">
          <CheckCircle2 className="h-8 w-8" />
        </div>

        <h1 className="text-2xl font-extrabold text-brand-ivory">تم حفظ طلبك بنجاح</h1>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="text-sm text-brand-muted">رقم الطلب:</span>
          <span
            data-testid="order-public-number"
            dir="ltr"
            className="rounded-xl border border-brand-gold/40 bg-brand-surface px-3.5 py-1.5 font-mono text-base font-extrabold text-brand-gold"
          >
            {order.public_order_number}
          </span>
          <button
            type="button"
            data-testid="copy-order-number-btn"
            onClick={() => copyText(order.public_order_number, 'num')}
            className="btn-ghost px-3 py-1.5 text-xs"
          >
            {copiedNum ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
            <span>{copiedNum ? 'تم النسخ' : 'نسخ رقم الطلب'}</span>
          </button>
        </div>

        <div className="flex justify-center">
          <span
            data-testid="order-status-badge"
            className={`inline-flex items-center rounded-full border px-3.5 py-1 text-xs font-bold ${statusMeta.badgeClass}`}
          >
            {statusMeta.labelAr}
          </span>
        </div>

        {/* Mandatory FR-009 / Acceptance Criterion 17 Disclaimer */}
        <div
          data-testid="order-confirmation-disclaimer"
          className="mx-auto flex max-w-xl items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-start text-xs leading-relaxed text-amber-950"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>
            <strong>تنبيه مهم:</strong> تم حفظ طلبك في قاعدة البيانات بحالة «بانتظار تأكيد الكاشير».
            فتح رابط واتساب لا يعني تأكيد الطلب أو تحصيل الدفع آلياً، ولا يُعد الطلب مؤكداً أو مدفوعاً
            إلا بعد مراجعة الكاشير وتأكيد التحصيل.
          </span>
        </div>
      </div>

      {/* WhatsApp Dual Send Buttons (FR-009) */}
      <section className="card-luxury space-y-4 p-6">
        <div className="space-y-1">
          <h2 className="text-lg font-extrabold text-brand-gold">
            اختر رقم واتساب لإرسال الطلب
          </h2>
          <p className="text-xs text-brand-muted">
            اختر أحد الرقمين المعتمدين أدناه لإرسال تفاصيل الطلب نفسه ورقم الطلب نفسه دون تكرار.
          </p>
        </div>

        {whatsappTargets.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {whatsappTargets.map((target, idx) => (
              <div
                key={target.id}
                className={`flex flex-col gap-2 rounded-2xl border p-4 ${
                  target.is_default
                    ? 'border-emerald-300 bg-emerald-50/70'
                    : 'border-orange-200 bg-brand-surface/70'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-brand-ivory">{target.label}</span>
                  {target.is_default && (
                    <span className="rounded-full bg-brand-gold px-2.5 py-0.5 text-[10px] font-bold text-white">
                      افتراضي
                    </span>
                  )}
                </div>
                <div dir="ltr" className="text-end font-mono text-xs font-bold text-brand-muted">
                  {target.phone_e164}
                </div>

                <a
                  href={target.waMeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid={`whatsapp-send-btn-${idx + 1}`}
                  data-phone={target.phone_e164}
                  onClick={() => handleWhatsAppSelect(target.id)}
                  className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 px-4 py-3 text-sm font-extrabold text-white shadow-sm transition-colors hover:bg-emerald-700"
                >
                  <MessageCircle className="h-5 w-5" />
                  <span>إرسال الطلب عبر واتساب ({idx + 1})</span>
                </a>

                <a
                  href={target.webFallbackUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => handleWhatsAppSelect(target.id)}
                  className="inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold text-brand-muted hover:text-brand-gold"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>فتح عبر WhatsApp Web (بديل المتصفح)</span>
                </a>
              </div>
            ))}
          </div>
        ) : (
          <div
            data-testid="no-active-whatsapp-alert"
            className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-800"
          >
            لا يوجد حالياً رقم واتساب نشط لاستقبال الطلب. يرجى نسخ ملخص الطلب أدناه والتواصل مع المحل.
          </div>
        )}

        {selectedContactId && (
          <p className="text-xs font-bold text-emerald-700">
            تم تسجيل اختيارك لجهة واتساب — يمكنك إعادة الإرسال بالرقم نفسه إذا لم تُرسل الرسالة بعد، ولن يتم إنشاء طلب مكرر.
          </p>
        )}

        {/* Fallback Copy Full Order Summary (Section 13) */}
        <div className="border-t border-orange-100 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-brand-muted">
              إذا تعذر فتح تطبيق واتساب، يمكنك نسخ ملخص الطلب الجاهز وإرساله يدوياً:
            </span>
            <button
              type="button"
              data-testid="copy-order-summary-btn"
              onClick={() => copyText(whatsappMessage, 'summary')}
              className="btn-outline-gold px-3.5 py-2 text-xs"
            >
              {copiedSummary ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>{copiedSummary ? 'تم نسخ ملخص الطلب' : 'نسخ نص رسالة الطلب'}</span>
            </button>
          </div>
          <pre
            dir="rtl"
            data-testid="whatsapp-message-preview"
            className="mt-3 max-h-56 overflow-auto whitespace-pre-wrap rounded-2xl border border-orange-100 bg-brand-surface p-3.5 font-sans text-xs leading-relaxed text-brand-ivory"
          >
            {whatsappMessage}
          </pre>
        </div>
      </section>

      {/* Itemized Order Summary */}
      <section className="card-luxury space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-brand-ivory">ملخص الطلب</h2>
          <span className="text-xs text-brand-muted">
            تاريخ الإنشاء: {formatDateTimeAden(order.created_at)}
          </span>
        </div>

        <div className="grid gap-3 rounded-2xl border border-orange-100 bg-brand-surface p-4 text-xs sm:grid-cols-2">
          <div>
            <span className="text-brand-muted">الاسم: </span>
            <strong className="text-brand-ivory">{order.customer_name_snapshot}</strong>
          </div>
          <div>
            <span className="text-brand-muted">الهاتف: </span>
            <strong dir="ltr" className="text-brand-ivory">
              {order.customer_phone_snapshot}
            </strong>
          </div>
          <div>
            <span className="text-brand-muted">طريقة الاستلام: </span>
            <strong className="text-brand-ivory">
              {order.fulfillment_method === 'delivery' ? 'توصيل' : 'استلام من المحل'}
            </strong>
          </div>
          <div>
            <span className="text-brand-muted">وسيلة الدفع: </span>
            <strong className="text-brand-ivory">{order.payment_method_label}</strong>
          </div>
          {order.fulfillment_method === 'delivery' && (
            <div className="sm:col-span-2">
              <span className="text-brand-muted">العنوان / المنطقة: </span>
              <strong className="text-brand-ivory">
                {[order.delivery_zone_name_snapshot, order.address_snapshot]
                  .filter(Boolean)
                  .join(' — ')}
              </strong>
            </div>
          )}
        </div>

        <div className="divide-y divide-orange-100">
          {order.items.map((item) => {
            const isByGram = item.pricing_mode_snapshot === 'by_gram';
            const isCashierPriced = item.pricing_mode_snapshot === 'cashier_priced';
            return (
              <div key={item.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                <div>
                  <div className="flex flex-wrap items-center gap-2 font-bold text-brand-ivory">
                    <span>
                      {item.product_name_snapshot}
                      {isByGram
                        ? ` — ${item.weight_grams ?? 500} جرام`
                        : ` × ${item.quantity}`}
                    </span>
                    {item.item_code_snapshot && (
                      <span
                        dir="ltr"
                        className="rounded-full border border-orange-200 bg-brand-surface px-2 py-0.5 font-mono text-[11px] font-bold text-brand-muted"
                      >
                        #{item.item_code_snapshot}
                      </span>
                    )}
                  </div>
                  {item.variant_name_snapshot && (
                    <div className="text-xs text-brand-gold">الحجم: {item.variant_name_snapshot}</div>
                  )}
                  {item.addons.length > 0 && (
                    <div className="text-xs text-brand-muted">
                      الإضافات:{' '}
                      {item.addons
                        .map(
                          (a) =>
                            `${a.addon_name_snapshot} (+${formatCurrency(a.addon_price_snapshot, currency)})`
                        )
                        .join('، ')}
                    </div>
                  )}
                  {item.notes && <div className="text-xs text-brand-muted">ملاحظة: {item.notes}</div>}
                </div>
                <div className="shrink-0 font-bold text-brand-ivory">
                  {isByGram || isCashierPriced ? (
                    <span className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-extrabold text-amber-900">
                      يُحتسب عند الكاشير
                    </span>
                  ) : (
                    formatCurrency(item.line_total, currency)
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="space-y-1.5 border-t border-orange-100 pt-4 text-sm">
          <div className="flex justify-between text-brand-muted">
            <span>المجموع الفرعي</span>
            <span>{formatCurrency(order.subtotal, currency)}</span>
          </div>
          {order.discount_total > 0 && (
            <div className="flex justify-between font-bold text-emerald-700">
              <span>الخصم</span>
              <span>- {formatCurrency(order.discount_total, currency)}</span>
            </div>
          )}
          <div className="flex justify-between text-brand-muted">
            <span>رسوم التوصيل</span>
            <span>{formatCurrency(order.delivery_fee, currency)}</span>
          </div>
          <div className="flex justify-between pt-2 text-lg font-extrabold text-brand-gold-dark">
            <span>الإجمالي النهائي</span>
            <span>{formatCurrency(order.grand_total, currency)}</span>
          </div>
        </div>
      </section>

      <div className="flex justify-center">
        <Link href="/menu" className="btn-outline-gold">
          <ShoppingBag className="h-4 w-4" />
          <span>العودة لتصفح القائمة</span>
        </Link>
      </div>
    </div>
  );
}
