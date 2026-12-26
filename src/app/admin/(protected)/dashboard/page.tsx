import Link from 'next/link';
import { AlertTriangle, ClipboardList, Package, TrendingUp, Truck } from 'lucide-react';
import { formatCurrency, ORDER_STATUS_META } from '@/lib/utils/arabic';
import { listAdminProducts } from '@/services/catalog.service';
import { getOrdersReportsSummary, listAdminOrders } from '@/services/orders.service';
import { getStoreSettings } from '@/services/settings.service';

export const dynamic = 'force-dynamic';

export default async function AdminDashboardPage() {
  const [summary, settings, recentOrders, allProducts] = await Promise.all([
    getOrdersReportsSummary(),
    getStoreSettings(),
    listAdminOrders({ limit: 8 }),
    listAdminProducts(),
  ]);

  const currency = settings.currency_config;
  const draftCount = allProducts.filter((p) => p.publication_status === 'draft').length;
  const publishedCount = allProducts.filter((p) => p.publication_status === 'published').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-ivory">لوحة المؤشرات</h1>
          <p className="mt-1 text-xs text-brand-muted">
            ملخص الطلبات وحالة الكتالوج — التوقيت المعتمد: Asia/Aden
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/products/new" className="btn-gold py-2 text-xs">
            + إضافة منتج
          </Link>
          <Link href="/admin/orders" className="btn-outline-gold py-2 text-xs">
            إدارة الطلبات
          </Link>
        </div>
      </div>

      {/* Critical Operational Alert if Zero Active WhatsApp Numbers (Section 13) */}
      {summary.activeWhatsAppCount === 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <div>
            <strong>تنبيه عاجل:</strong> لا يوجد أي رقم واتساب نشط حالياً! لن يتمكن العملاء من إرسال
            الطلبات عبر واتساب.{' '}
            <Link href="/admin/contacts" className="font-bold text-brand-gold-dark underline">
              تفعيل رقم واتساب الآن
            </Link>
          </div>
        </div>
      )}

      {draftCount > 0 && publishedCount === 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            يوجد حالياً <strong>{draftCount}</strong> منتجاً في حالة <strong>مسودة</strong> (لم يُنشر
            أي منتج تلقائياً بأسعار غير معتمدة). راجع الأسعار والصور في{' '}
            <Link href="/admin/products" className="font-bold text-brand-gold-dark underline">
              إدارة المنتجات
            </Link>{' '}
            لنشر الأصناف المعتمدة.
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card-luxury p-5">
          <div className="flex items-center justify-between text-xs text-brand-muted">
            <span>طلبات اليوم / الأسبوع / الشهر</span>
            <ClipboardList className="h-4 w-4 text-brand-gold" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-brand-ivory">
            {summary.ordersToday}{' '}
            <span className="text-sm font-semibold text-brand-muted">
              / {summary.ordersThisWeek} / {summary.ordersThisMonth}
            </span>
          </div>
        </div>

        <div className="card-luxury p-5">
          <div className="flex items-center justify-between text-xs text-brand-muted">
            <span>إجمالي الطلبات (غير الملغاة)</span>
            <TrendingUp className="h-4 w-4 text-brand-gold" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-brand-gold">
            {formatCurrency(summary.nonCancelledOrderValue, currency)}
          </div>
          <p className="mt-1 text-[11px] text-brand-muted">
            قيمة الطلبات المسجلة (وليست إيراداً محصّلاً فعلياً)
          </p>
        </div>

        <div className="card-luxury p-5">
          <div className="flex items-center justify-between text-xs text-brand-muted">
            <span>المنتجات (منشور / مسودة)</span>
            <Package className="h-4 w-4 text-brand-gold" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-brand-ivory">
            {publishedCount}{' '}
            <span className="text-sm font-semibold text-brand-muted">/ {draftCount} مسودة</span>
          </div>
        </div>

        <div className="card-luxury p-5">
          <div className="flex items-center justify-between text-xs text-brand-muted">
            <span>التوصيل مقابل الاستلام</span>
            <Truck className="h-4 w-4 text-brand-gold" />
          </div>
          <div className="mt-2 space-y-1 text-xs font-bold">
            {summary.byFulfillment.length > 0 ? (
              summary.byFulfillment.map((f) => (
                <div key={f.fulfillment_method} className="flex justify-between">
                  <span className="text-brand-muted">
                    {f.fulfillment_method === 'delivery' ? 'توصيل' : 'استلام من المحل'}
                  </span>
                  <span className="text-brand-ivory">{f.count} طلب</span>
                </div>
              ))
            ) : (
              <span className="text-brand-muted">لا توجد طلبات بعد</span>
            )}
          </div>
        </div>
      </div>

      {/* Recent Orders & Top Products */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="card-luxury space-y-3 p-5 lg:col-span-8">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-brand-ivory">أحدث الطلبات</h2>
            <Link href="/admin/orders" className="text-xs font-bold text-brand-gold hover:underline">
              عرض الكل
            </Link>
          </div>

          {recentOrders.orders.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead className="border-b border-orange-100 text-brand-muted">
                  <tr>
                    <th className="py-2 text-start">رقم الطلب</th>
                    <th className="py-2 text-start">العميل</th>
                    <th className="py-2 text-start">الإجمالي</th>
                    <th className="py-2 text-start">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-orange-50">
                  {recentOrders.orders.map((ord) => {
                    const meta = ORDER_STATUS_META[ord.status];
                    return (
                      <tr key={ord.id} className="hover:bg-brand-surface/70">
                        <td className="py-2.5 font-mono font-bold text-brand-gold">
                          <Link href={`/admin/orders/${ord.id}`} className="hover:underline">
                            {ord.public_order_number}
                          </Link>
                        </td>
                        <td className="py-2.5">{ord.customer_name_snapshot}</td>
                        <td className="py-2.5 font-bold">
                          {formatCurrency(ord.grand_total, currency)}
                        </td>
                        <td className="py-2.5">
                          <span
                            className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                              meta?.badgeClass ?? ''
                            }`}
                          >
                            {meta?.labelAr ?? ord.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="py-6 text-center text-xs text-brand-muted">لا توجد طلبات مسجلة بعد.</p>
          )}
        </section>

        <section className="card-luxury space-y-3 p-5 lg:col-span-4">
          <h2 className="text-base font-extrabold text-brand-ivory">الأصناف الأكثر طلباً</h2>
          {summary.topProducts.length > 0 ? (
            <ul className="space-y-2.5 text-xs">
              {summary.topProducts.map((tp, idx) => (
                <li
                  key={tp.product_name}
                  className="flex items-center justify-between rounded-xl border border-orange-100 bg-brand-surface px-3 py-2"
                >
                  <span className="font-bold text-brand-ivory">
                    {idx + 1}. {tp.product_name}
                  </span>
                  <span className="font-mono font-bold text-brand-gold">{tp.total_quantity}×</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-center text-xs text-brand-muted">لا توجد بيانات بعد.</p>
          )}
        </section>
      </div>
    </div>
  );
}
