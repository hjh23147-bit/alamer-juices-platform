'use client';

import { useEffect, useMemo, useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { type CategoryRecord, type ProductRecord } from '@/services/catalog.service';
import { normalizeArabicSearch } from '@/lib/utils/arabic';
import { ProductCard } from './ProductCard';

interface MenuBrowserProps {
  initialProducts: ProductRecord[];
  categories: CategoryRecord[];
  currency: { code: string; symbol: string; decimals: number };
  initialSearch?: string;
  initialCategory?: string;
  hideCategoryPills?: boolean;
}

const PAGE_SIZE = 24;

export function MenuBrowser({
  initialProducts,
  categories,
  currency,
  initialSearch = '',
  initialCategory = 'all',
  hideCategoryPills = false,
}: MenuBrowserProps) {
  const [search, setSearch] = useState(initialSearch);
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory);
  const [availableOnly, setAvailableOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [sortBy, setSortBy] = useState<'default' | 'popular' | 'price_asc' | 'price_desc' | 'newest'>(
    'default'
  );
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [search, selectedCategory, availableOnly, maxPrice, sortBy]);

  const filtered = useMemo(() => {
    const getEffPrice = (p: ProductRecord) => {
      const av = p.variants.filter((v) => v.is_available);
      return av.length > 0 ? Math.min(...av.map((v) => v.price)) : p.base_price ?? 0;
    };

    const rawTrim = search.trim();
    const needle = normalizeArabicSearch(rawTrim);
    const maxNum = maxPrice.trim() ? Number(maxPrice) : null;

    const list = initialProducts.filter((p) => {
      if (selectedCategory !== 'all' && p.category_slug !== selectedCategory) return false;
      if (availableOnly && p.availability_status !== 'available') return false;
      if (maxNum !== null && Number.isFinite(maxNum) && getEffPrice(p) > maxNum) return false;
      if (needle) {
        const hay = normalizeArabicSearch(
          `${p.item_code ?? ''} ${p.name_ar} ${p.name_en ?? ''} ${p.description ?? ''} ${p.category_name_ar ?? ''}`
        );
        if (!hay.includes(needle) && !(p.item_code && p.item_code.includes(rawTrim))) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'popular') {
      sorted.sort((a, b) => (b.order_count ?? 0) - (a.order_count ?? 0));
    } else if (sortBy === 'price_asc') {
      sorted.sort((a, b) => getEffPrice(a) - getEffPrice(b));
    } else if (sortBy === 'price_desc') {
      sorted.sort((a, b) => getEffPrice(b) - getEffPrice(a));
    } else if (sortBy === 'newest') {
      sorted.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }
    return sorted;
  }, [initialProducts, search, selectedCategory, availableOnly, maxPrice, sortBy]);

  const visibleProducts = filtered.slice(0, visibleCount);
  const hasMore = filtered.length > visibleCount;

  return (
    <div className="space-y-6">
      {/* Search & Filters */}
      <div className="card-luxury space-y-4 p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute right-3.5 top-3.5 h-4 w-4 text-brand-muted" />
            <input
              type="search"
              data-testid="menu-search-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث باسم الصنف أو رقمه (مثال: 104 أو مانجو)..."
              aria-label="بحث في القائمة"
              className="input-luxury pe-4 ps-4 pr-10"
            />
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="ترتيب المنتجات"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="input-luxury"
            >
              <option value="default">الترتيب الافتراضي</option>
              <option value="popular">الأكثر طلباً</option>
              <option value="price_asc">السعر: من الأقل للأعلى</option>
              <option value="price_desc">السعر: من الأعلى للأقل</option>
              <option value="newest">الأحدث</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <input
              type="number"
              min={0}
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder={`السعر حتى (${currency.symbol})`}
              aria-label="الحد الأقصى للسعر"
              className="input-luxury"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-orange-200/90 bg-brand-surface/70 px-3 py-2.5 text-xs font-bold text-brand-ivory md:col-span-2">
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={(e) => setAvailableOnly(e.target.checked)}
              className="h-4 w-4 accent-brand-gold"
            />
            <span>المتوفر فقط</span>
          </label>
        </div>

        {/* Category Pills */}
        {!hideCategoryPills && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-muted">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              الأقسام:
            </span>
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                selectedCategory === 'all'
                  ? 'bg-brand-gold text-white shadow-sm'
                  : 'border border-orange-200/80 bg-brand-surface/60 text-brand-ivory hover:bg-brand-surface'
              }`}
            >
              الكل ({initialProducts.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.slug)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  selectedCategory === cat.slug
                    ? 'bg-brand-gold text-white shadow-sm'
                    : 'border border-orange-200/80 bg-brand-surface/60 text-brand-ivory hover:bg-brand-surface'
                }`}
              >
                {cat.name_ar}
                {typeof cat.published_product_count === 'number'
                  ? ` (${cat.published_product_count})`
                  : ''}
              </button>
            ))}
          </div>
        )}

        <div className="text-xs font-semibold text-brand-muted">
          عرض <strong className="text-brand-ivory">{visibleProducts.length}</strong> من أصل{' '}
          <strong className="text-brand-ivory">{filtered.length}</strong> صنف
        </div>
      </div>

      {/* Results */}
      {visibleProducts.length > 0 ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {visibleProducts.map((product) => (
              <ProductCard key={product.id} product={product} currency={currency} />
            ))}
          </div>
          {hasMore && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                className="btn-outline-gold px-8 py-2.5 text-sm"
              >
                عرض المزيد ({filtered.length - visibleCount} صنف متبقي)
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="card-luxury p-10 text-center">
          <p className="text-base font-bold text-brand-ivory">لا توجد منتجات مطابقة لخيارات البحث.</p>
          <p className="mt-1 text-xs text-brand-muted">
            جرّب تعديل كلمة البحث أو رقم الصنف أو اختيار قسم آخر.
          </p>
        </div>
      )}
    </div>
  );
}
