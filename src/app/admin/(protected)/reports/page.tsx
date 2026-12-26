import { Download } from 'lucide-react';
import { formatCurrency, ORDER_STATUS_META } from '@/lib/utils/arabic';
import { getOrdersReportsSummary } from '@/services/orders.service';
import { getStoreSettings } from '@/services/settings.service';

export const dynamic = 'force-dynamic';

export default async function AdminReportsPage() {
  const [summary, settings] = await Promise.all([
    getOrdersReportsSummary(),
    getStoreSettings(),
  ]);
  const currency = settings.currency_config;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-ivory">التقارير والمؤشرات</h1>
          <p className="mt-1 text-xs text-brand-muted">
            ملاحظة: الأرقام المالية تمثل «إجمالي الطلبات المسجلة» ولا تُعد إيراداً محصّلاً فعلياً.
          </p>
        </div>
        <a href="/api/admin/reports/export" className="btn-gold py-2.5 text-xs">
          <Download className="h-4 w-4" />
          <span>تصدير جميع الطلبات CSV</span>
        </a>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card-luxury p-5">
          <div className="text-xs text-brand-muted">طلبات اليوم</div>
          <div className="mt-1 text-2xl font-extrabold text-brand-ivory">{summary.ordersToday}</div>
        </div>
        <div className="card-luxury p-5">
          <div className="text-xs text-brand-muted">طلبات آخر 7 أيام</div>
          <div className="mt-1 text-2xl font-extrabold text-brand-ivory">{summary.ordersThisWeek}</div>
        </div>
        <div className="card-luxury p-5">
          <div className="text-xs text-brand-muted">طلبات آخر 30 يوماً</div>
          <div className="mt-1 text-2xl font-extrabold text-brand-ivory">{summary.ordersThisMonth}</div>
        </div>
        <div className="card-luxury p-5">
          <div className="text-xs text-brand-muted">إجمالي الطلبات (غير الملغاة)</div>
          <div className="mt-1 text-2xl font-extrabold text-brand-gold">
            {formatCurrency(summary.nonCancelledOrderValue, currency)}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card-luxury space-y-3 p-5">
          <h2 className="text-base font-extrabold text-brand-gold">الطلبات بحسب الحالة</h2>
          {summary.byStatus.length === 0 ? (
            <p className="text-xs text-brand-muted">لا توجد بيانات.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {summary.byStatus.map((row) => (
                <div
                  key={row.status}
                  className="flex items-center justify-between rounded-xl border border-orange-100 bg-brand-surface px-4 py-2.5"
                >
                  <span>{ORDER_STATUS_META[row.status]?.labelAr ?? row.status}</span>
                  <strong className="font-mono text-brand-gold">{row.count}</strong>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card-luxury space-y-3 p-5">
          <h2 className="text-base font-extrabold text-brand-gold">الأصناف الأكثر طلباً</h2>
          {summary.topProducts.length === 0 ? (
            <p className="text-xs text-brand-muted">لا توجد بيانات.</p>
          ) : (
            <table className="w-full text-start text-xs">
              <thead className="border-b border-orange-100 text-brand-muted">
                <tr>
                  <th className="py-2 text-start">الصنف</th>
                  <th className="py-2 text-start">الكمية</th>
                  <th className="py-2 text-start">إجمالي الطلبات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-orange-50">
                {summary.topProducts.map((tp) => (
                  <tr key={tp.product_name}>
                    <td className="py-2.5 font-bold">{tp.product_name}</td>
                    <td className="py-2.5 font-mono">{tp.total_quantity}</td>
                    <td className="py-2.5 font-bold text-brand-gold">
                      {formatCurrency(tp.total_value, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  );
}
