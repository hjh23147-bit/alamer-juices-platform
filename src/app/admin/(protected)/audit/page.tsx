'use client';

import { useCallback, useEffect, useState } from 'react';
import { History } from 'lucide-react';
import { apiFetch } from '@/lib/client/api';
import { formatDateTimeAden } from '@/lib/utils/arabic';
import { type AuditLogRow } from '@/services/audit.service';

export default function AdminAuditPage() {
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [entityType, setEntityType] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const qs = entityType ? `?entityType=${encodeURIComponent(entityType)}` : '';
      const data = await apiFetch<{ logs: AuditLogRow[] }>(`/api/admin/audit${qs}`);
      setLogs(data.logs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر جلب سجل التدقيق.');
    }
  }, [entityType]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <History className="h-6 w-6 text-brand-gold" />
          <div>
            <h1 className="text-2xl font-extrabold text-brand-ivory">سجل التدقيق والتغييرات</h1>
            <p className="text-xs text-brand-muted">
              توثيق كامل لتغييرات الأسعار والأرقام والإعدادات وحالات الطلبات والحسابات.
            </p>
          </div>
        </div>
        <select
          value={entityType}
          onChange={(e) => setEntityType(e.target.value)}
          className="input-luxury w-56 text-xs"
        >
          <option value="">كل الكيانات</option>
          <option value="products">المنتجات</option>
          <option value="categories">الأقسام</option>
          <option value="orders">الطلبات</option>
          <option value="whatsapp_contacts">أرقام واتساب</option>
          <option value="delivery_zones">مناطق التوصيل</option>
          <option value="store_settings">إعدادات المتجر</option>
          <option value="admin_users">حسابات الإدارة</option>
        </select>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-bold text-rose-800">
          {error}
        </div>
      )}

      <div className="card-luxury overflow-x-auto p-4">
        <table className="w-full min-w-[640px] text-start text-xs">
          <thead className="border-b border-orange-100 text-brand-muted">
            <tr>
              <th className="py-2 text-start">الوقت (عدن)</th>
              <th className="py-2 text-start">المستخدم</th>
              <th className="py-2 text-start">الإجراء</th>
              <th className="py-2 text-start">الكيان</th>
              <th className="py-2 text-start">المعرف</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-orange-50">
            {logs.map((log) => (
              <tr key={log.id} className="hover:bg-brand-surface/70">
                <td className="py-2.5 text-brand-muted">{formatDateTimeAden(log.created_at)}</td>
                <td dir="ltr" className="py-2.5 text-end font-mono text-[11px]">
                  {log.actor_email || 'النظام'}
                </td>
                <td dir="ltr" className="py-2.5 text-end font-mono font-bold text-brand-gold">
                  {log.action}
                </td>
                <td className="py-2.5">{log.entity_type}</td>
                <td dir="ltr" className="py-2.5 text-end font-mono text-[10px] text-brand-muted">
                  {log.entity_id ?? '-'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
