import type { Metadata } from 'next';
import Link from 'next/link';
import { Crown, Smartphone, UtensilsCrossed } from 'lucide-react';
import { DeveloperCreditCard } from '@/components/store/DeveloperCreditCard';
import { getStoreSettings } from '@/services/settings.service';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'من نحن',
  description: 'تعرّف على قصة عصائر الأمير – Alamer Juices في صنعاء ومعلومات المتجر والمطور.',
};

export default async function AboutPage() {
  const settings = await getStoreSettings();
  const { store_identity: id, content_pages: pages, developer_profile: dev } = settings;

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 pt-6">
      <div className="card-luxury space-y-5 p-6 sm:p-10">
        <div className="inline-flex items-center gap-2 rounded-full border border-brand-gold/40 bg-brand-gold/10 px-3.5 py-1 text-xs font-bold text-brand-gold">
          <Crown className="h-4 w-4" />
          <span>{id.name_ar} – {id.name_en}</span>
        </div>

        <h1 className="text-2xl font-extrabold text-brand-ivory sm:text-3xl">
          {pages.about_title}
        </h1>

        <div className="whitespace-pre-line text-sm leading-loose text-brand-muted sm:text-base">
          {pages.about_body}
        </div>

        <div className="flex flex-wrap gap-3 pt-4">
          <Link href="/menu" className="btn-gold">
            <UtensilsCrossed className="h-4 w-4" />
            <span>استعرض قائمة المنتجات</span>
          </Link>
          <Link href="/app-info" className="btn-outline-gold">
            <Smartphone className="h-4 w-4" />
            <span>معلومات التطبيق</span>
          </Link>
        </div>
      </div>

      {/* Developer Credit Section inside Store Info Page */}
      <div data-testid="about-developer-section" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-brand-ivory">تطوير المنصة</h2>
          <Link href="/developer" className="text-xs font-bold text-brand-gold-dark hover:underline">
            صفحة المطور ←
          </Link>
        </div>
        <DeveloperCreditCard profile={dev} variant="embedded" />
      </div>
    </div>
  );
}
