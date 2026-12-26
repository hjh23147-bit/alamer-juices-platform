import type { Metadata } from 'next';
import { ShieldCheck, Truck, RefreshCw, Ban } from 'lucide-react';
import { getStoreSettings } from '@/services/settings.service';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'السياسات والخصوصية',
  description: 'سياسة التوصيل والإلغاء والاستبدال والخصوصية لمنصة عصائر الأمير.',
};

export default async function PoliciesPage() {
  const settings = await getStoreSettings();
  const p = settings.content_pages;

  const sections = [
    { icon: Truck, title: 'سياسة التوصيل والاستلام', body: p.delivery_policy },
    { icon: Ban, title: 'سياسة الإلغاء وتأكيد الطلب', body: p.cancellation_policy },
    { icon: RefreshCw, title: 'سياسة الاستبدال والمعالجة', body: p.replacement_policy },
    { icon: ShieldCheck, title: 'سياسة الخصوصية وحماية البيانات', body: p.privacy_policy },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 pt-6">
      <div>
        <h1 className="text-2xl font-extrabold text-brand-ivory sm:text-3xl">
          السياسات والخصوصية
        </h1>
        <p className="mt-1 text-sm text-brand-muted">
          جميع السياسات التالية قابلة للتحديث المستمر من لوحة إدارة المتجر.
        </p>
      </div>

      <div className="space-y-4">
        {sections.map((sec) => {
          const Icon = sec.icon;
          return (
            <section key={sec.title} className="card-luxury space-y-2.5 p-6">
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-brand-gold">
                <Icon className="h-5 w-5" />
                <span>{sec.title}</span>
              </h2>
              <p className="whitespace-pre-line text-sm leading-loose text-brand-muted">
                {sec.body}
              </p>
            </section>
          );
        })}
      </div>
    </div>
  );
}
