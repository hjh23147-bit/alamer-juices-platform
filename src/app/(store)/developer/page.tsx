import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Info, Smartphone, UtensilsCrossed } from 'lucide-react';
import { DeveloperCreditCard } from '@/components/store/DeveloperCreditCard';
import { getStoreSettings } from '@/services/settings.service';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'المطور',
  description: 'بيانات مطور ومهندس منصة وتطبيق متجر عصائر الأمير — م. وسام النظاري (Wesam Al-Nadhari).',
};

export default async function DeveloperPage() {
  const settings = await getStoreSettings();
  const { developer_profile: dev, store_identity: id } = settings;

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 pt-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-gold hover:underline"
        >
          <ArrowRight className="h-4 w-4" />
          <span>العودة إلى الرئيسية</span>
        </Link>

        <div className="flex items-center gap-3 text-xs font-bold text-brand-muted">
          <Link href="/about" className="inline-flex items-center gap-1 hover:text-brand-gold-dark">
            <Info className="h-3.5 w-3.5" />
            <span>معلومات المتجر</span>
          </Link>
          <span>•</span>
          <Link href="/app-info" className="inline-flex items-center gap-1 hover:text-brand-gold-dark">
            <Smartphone className="h-3.5 w-3.5" />
            <span>معلومات التطبيق</span>
          </Link>
        </div>
      </div>

      <header className="space-y-2">
        <h1 className="text-2xl font-extrabold text-brand-ivory sm:text-3xl">المطور</h1>
        <p className="text-sm text-brand-muted">
          بطاقة التعريف الرسمية بمطور ومهندس منصة وتطبيق {id.name_ar} ({id.name_en}).
        </p>
      </header>

      <DeveloperCreditCard profile={dev} variant="full" />

      <div className="flex flex-wrap justify-center gap-3 pt-2">
        <Link href="/menu" className="btn-outline-gold text-xs">
          <UtensilsCrossed className="h-4 w-4" />
          <span>تصفح قائمة المنتجات</span>
        </Link>
        <Link href="/app-info" className="btn-ghost text-xs">
          <Smartphone className="h-4 w-4" />
          <span>معلومات التطبيق</span>
        </Link>
      </div>
    </div>
  );
}
