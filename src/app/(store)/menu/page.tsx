import type { Metadata } from 'next';
import { MenuBrowser } from '@/components/store/MenuBrowser';
import { listCategories, listPublicProducts } from '@/services/catalog.service';
import { getStoreSettings } from '@/services/settings.service';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'القائمة',
  description: 'تصفح جميع العصائر الطبيعية، الكوكتيلات، الزجاجات، البوكسات، السندويشات والوجبات الخفيفة.',
};

export default async function MenuPage(props: {
  searchParams: Promise<{ search?: string; category?: string }>;
}) {
  const sp = await props.searchParams;
  const [products, categories, settings] = await Promise.all([
    listPublicProducts(),
    listCategories({ publicOnly: true }),
    getStoreSettings(),
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 pt-6">
      <div>
        <h1 className="text-2xl font-extrabold text-brand-ivory sm:text-3xl">قائمة المنتجات</h1>
        <p className="mt-1 text-sm text-brand-muted">
          اختر أصنافك المفضلة من الأقسام العشرة أو ابحث بالاسم أو رقم الصنف ثم أرسل طلبك عبر واتساب.
        </p>
      </div>
      <MenuBrowser
        initialProducts={products}
        categories={categories}
        currency={settings.currency_config}
        initialSearch={sp.search ?? ''}
        initialCategory={sp.category ?? 'all'}
      />
    </div>
  );
}
