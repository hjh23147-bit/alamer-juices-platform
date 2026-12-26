import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { MenuBrowser } from '@/components/store/MenuBrowser';
import { getCategoryBySlug, listPublicProducts } from '@/services/catalog.service';
import { getStoreSettings } from '@/services/settings.service';

export const dynamic = 'force-dynamic';

export async function generateMetadata(props: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await props.params;
  const category = await getCategoryBySlug(decodeURIComponent(slug), true);
  if (!category) return { title: 'القسم غير موجود' };
  return {
    title: category.name_ar,
    description: category.description || `منتجات قسم ${category.name_ar} في منصة عصائر الأمير.`,
    openGraph: {
      title: category.name_ar,
      description: category.description || undefined,
      images: category.image_url ? [category.image_url] : undefined,
    },
  };
}

export default async function CategoryPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const decodedSlug = decodeURIComponent(slug);
  const [category, settings] = await Promise.all([
    getCategoryBySlug(decodedSlug, true),
    getStoreSettings(),
  ]);

  if (!category) notFound();

  const products = await listPublicProducts({ categoryId: category.id });

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 pt-6">
      <Link
        href="/menu"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-gold hover:underline"
      >
        <ArrowRight className="h-4 w-4" />
        <span>العودة إلى القائمة</span>
      </Link>

      <div className="card-luxury flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center">
        {category.image_url && (
          <img
            src={category.image_url}
            alt={category.name_ar}
            className="h-20 w-20 rounded-2xl border border-brand-gold/30 object-cover"
          />
        )}
        <div>
          <h1 className="text-2xl font-extrabold text-brand-ivory sm:text-3xl">
            {category.name_ar}
          </h1>
          {category.description && (
            <p className="mt-1.5 text-sm text-brand-muted">{category.description}</p>
          )}
        </div>
      </div>

      {products.length > 0 ? (
        <MenuBrowser
          initialProducts={products}
          categories={[category]}
          currency={settings.currency_config}
          hideCategoryPills
        />
      ) : (
        <div className="card-luxury p-10 text-center text-sm text-brand-muted">
          لا توجد منتجات منشورة في هذا القسم حالياً.
        </div>
      )}
    </div>
  );
}
