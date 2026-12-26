import type { Metadata } from 'next';
import Link from 'next/link';
import {
  CheckCircle2,
  Crown,
  MessageCircle,
  ShieldCheck,
  Smartphone,
  UtensilsCrossed,
} from 'lucide-react';
import { DeveloperCreditCard } from '@/components/store/DeveloperCreditCard';
import { getStoreSettings } from '@/services/settings.service';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'معلومات التطبيق',
  description: 'معلومات منصة وتطبيق الويب (PWA) لمتجر عصائر الأمير وبيانات المطور.',
};

export default async function AppInfoPage() {
  const settings = await getStoreSettings();
  const { store_identity: id, location_and_contact: loc, developer_profile: dev } = settings;

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 pt-6">
      <section className="card-luxury space-y-5 p-6 sm:p-9">
        <div className="inline-flex items-center gap-2 rounded-full border border-brand-gold/40 bg-brand-surface px-3.5 py-1 text-xs font-extrabold text-brand-gold-dark">
          <Smartphone className="h-4 w-4 text-brand-gold" />
          <span>معلومات التطبيق — App Information</span>
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-extrabold text-brand-ivory sm:text-3xl">
            تطبيق ومنصة {id.name_ar} ({id.name_en})
          </h1>
          <p className="text-sm leading-relaxed text-brand-muted">
            منصة تجارة إلكترونية عربية متكاملة قابلة للتثبيت كتطبيق هاتف (PWA) لتصفح الأقسام والأصناف
            وتكوين سلة المشتريات وإرسال الطلبات مباشرة عبر واتساب، مع شاشة كاشير ولوحة إدارة مركزية.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-orange-100 bg-brand-surface/70 p-4 text-xs">
            <div className="font-bold text-brand-muted">اسم التطبيق</div>
            <div className="mt-1 flex items-center gap-1.5 text-sm font-extrabold text-brand-ivory">
              <Crown className="h-4 w-4 text-brand-gold" />
              <span>{id.name_ar} – {id.name_en}</span>
            </div>
          </div>

          <div className="rounded-2xl border border-orange-100 bg-brand-surface/70 p-4 text-xs">
            <div className="font-bold text-brand-muted">الإصدار والتوافق</div>
            <div className="mt-1 text-sm font-extrabold text-brand-ivory">
              v1.0.0 — ويب وتطبيق هاتف (PWA / RTL)
            </div>
          </div>

          <div className="rounded-2xl border border-orange-100 bg-brand-surface/70 p-4 text-xs">
            <div className="font-bold text-brand-muted">الموقع</div>
            <div className="mt-1 text-sm font-bold text-brand-ivory">{loc.address}</div>
          </div>

          <div className="rounded-2xl border border-orange-100 bg-brand-surface/70 p-4 text-xs">
            <div className="font-bold text-brand-muted">اللغات والاتجاه</div>
            <div className="mt-1 text-sm font-bold text-brand-ivory">العربية (RTL) مع دعم الإنجليزية</div>
          </div>
        </div>

        <ul className="grid gap-2.5 pt-2 text-xs font-semibold text-brand-ivory sm:grid-cols-3">
          <li className="flex items-center gap-2 rounded-xl border border-orange-100 bg-white p-3">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>تثبيت مباشر على الهاتف (PWA)</span>
          </li>
          <li className="flex items-center gap-2 rounded-xl border border-orange-100 bg-white p-3">
            <MessageCircle className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>إرسال منظم للطلبات عبر واتساب</span>
          </li>
          <li className="flex items-center gap-2 rounded-xl border border-orange-100 bg-white p-3">
            <ShieldCheck className="h-4 w-4 shrink-0 text-brand-gold" />
            <span>حفظ دائم وآمن للطلبات والفواتير</span>
          </li>
        </ul>

        <div className="flex flex-wrap gap-3 pt-2">
          <Link href="/menu" className="btn-gold text-xs">
            <UtensilsCrossed className="h-4 w-4" />
            <span>تصفح القائمة</span>
          </Link>
          <Link href="/about" className="btn-outline-gold text-xs">
            <span>معلومات المتجر</span>
          </Link>
        </div>
      </section>

      {/* Developer Info Section inside App Info Page */}
      <div data-testid="app-info-developer-section" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-brand-ivory">معلومات المطور</h2>
          <Link href="/developer" className="text-xs font-bold text-brand-gold-dark hover:underline">
            فتح صفحة المطور المستقلة ←
          </Link>
        </div>
        <DeveloperCreditCard profile={dev} variant="embedded" />
      </div>
    </div>
  );
}
