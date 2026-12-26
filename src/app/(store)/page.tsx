import Link from 'next/link';
import {
  ArrowLeft,
  Award,
  Clock,
  Crown,
  Leaf,
  MapPin,
  MessageCircle,
  Search,
  ShoppingBag,
  Sparkles,
  Tag,
  Truck,
  UtensilsCrossed,
} from 'lucide-react';
import { ProductCard } from '@/components/store/ProductCard';
import { evaluateStoreOpenStatus, formatDateTimeAden } from '@/lib/utils/arabic';
import { listCategories, listOffers, listPublicProducts } from '@/services/catalog.service';
import { getStoreSettings, listWhatsAppContacts } from '@/services/settings.service';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [settings, categories, featuredProducts, allPublished, activeOffers, whatsappContacts] =
    await Promise.all([
      getStoreSettings(),
      listCategories({ publicOnly: true }),
      listPublicProducts({ featuredOnly: true, sort: 'popular' }),
      listPublicProducts({ sort: 'popular' }),
      listOffers(true),
      listWhatsAppContacts(true),
    ]);

  const openStatus = evaluateStoreOpenStatus(settings.working_hours);
  const { store_identity: id, location_and_contact: loc, currency_config: currency, content_pages: pages } =
    settings;
  const showcaseProducts =
    featuredProducts.length > 0 ? featuredProducts.slice(0, 8) : allPublished.slice(0, 8);
  const showcaseIds = new Set(showcaseProducts.map((p) => p.id));
  const latestProducts = [...allPublished]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .filter((p) => !showcaseIds.has(p.id))
    .slice(0, 8);
  const defaultWa = whatsappContacts.find((c) => c.is_default) ?? whatsappContacts[0];

  return (
    <div className="space-y-14">
      {/* ================================================================
          SECTION 1: BRIGHT CITRUS WAVE HERO (Inspired by reference design)
      ================================================================= */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#FFFDF9] via-[#FFF6E9] to-[#FFE7C7]">
        {/* Top-left glowing orange citrus wave */}
        <svg
          aria-hidden="true"
          viewBox="0 0 600 320"
          className="pointer-events-none absolute -left-16 -top-10 h-64 w-80 opacity-90 sm:h-80 sm:w-[460px]"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="topOrangeWave" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F26513" />
              <stop offset="55%" stopColor="#FF9E2C" />
              <stop offset="100%" stopColor="#FFD27D" stopOpacity="0.35" />
            </linearGradient>
          </defs>
          <path
            d="M0,0 L520,0 C420,90 360,180 220,210 C110,234 50,280 0,300 Z"
            fill="url(#topOrangeWave)"
          />
        </svg>

        {/* Bottom-right flowing citrus ribbon wave transitioning into pure white */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 160"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-20 w-full sm:h-28"
          preserveAspectRatio="none"
        >
          <path
            d="M0,120 C240,60 440,150 740,105 C980,70 1160,15 1440,65 L1440,160 L0,160 Z"
            fill="#F27A1A"
            fillOpacity="0.92"
          />
          <path
            d="M0,145 C320,95 560,165 880,125 C1120,95 1290,65 1440,95 L1440,160 L0,160 Z"
            fill="#FFFFFF"
          />
        </svg>

        <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-6 sm:pb-28 sm:pt-10">
          {/* Editable Announcement Pill */}
          {id.hero_announcement && (
            <div className="mb-6 flex justify-center sm:justify-start">
              <div className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-white/90 px-4 py-1.5 text-xs font-bold text-brand-gold-dark shadow-sm backdrop-blur-sm">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-brand-gold" />
                <span>{id.hero_announcement}</span>
              </div>
            </div>
          )}

          <div className="grid items-center gap-8 lg:grid-cols-12">
            {/* RTL Start (Right): Deep Royal Navy Headline + Tagline + Orange Pill CTAs */}
            <div className="space-y-5 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full bg-brand-ivory/10 px-3.5 py-1 text-xs font-extrabold text-brand-ivory">
                <Crown className="h-4 w-4 text-brand-gold" />
                <span>{id.name_en}</span>
              </div>

              <h1 className="text-3xl font-extrabold leading-snug text-brand-ivory sm:text-5xl sm:leading-tight">
                {id.name_ar} ..
                <span className="mt-1 block text-brand-gold-dark">
                  طزاجة الفواكه الطبيعية في كل كوب
                </span>
              </h1>

              <p className="max-w-xl text-sm leading-relaxed text-brand-muted sm:text-base">
                {id.tagline}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link href="/menu" className="btn-gold">
                  <UtensilsCrossed className="h-4 w-4" />
                  <span>{id.hero_cta_menu || 'تصفح القائمة'}</span>
                </Link>

                <Link href="/cart" className="btn-outline-gold">
                  <ShoppingBag className="h-4 w-4 text-brand-gold-dark" />
                  <span>عرض السلة</span>
                </Link>

                {defaultWa ? (
                  <a
                    href={`https://wa.me/${defaultWa.phone_e164.replace('+', '')}?text=${encodeURIComponent(`السلام عليكم، أرغب بالطلب من ${id.name_ar}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-outline-gold"
                  >
                    <MessageCircle className="h-4 w-4 text-emerald-600" />
                    <span>{id.hero_cta_whatsapp || 'اطلب عبر واتساب'}</span>
                  </a>
                ) : (
                  <Link href="/contact" className="btn-outline-gold">
                    <MessageCircle className="h-4 w-4" />
                    <span>تواصل معنا</span>
                  </Link>
                )}
              </div>

              {/* Quick Storefront Search Bar (Name or POS Item Code) */}
              <form
                action="/menu"
                method="GET"
                className="flex max-w-xl items-center gap-2 rounded-2xl border border-orange-200 bg-white/95 p-1.5 shadow-sm"
              >
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-brand-muted" />
                  <input
                    type="search"
                    name="search"
                    placeholder="ابحث باسم الصنف أو رقمه (مثال: مانجو أو 104)..."
                    aria-label="البحث عن الأصناف"
                    data-testid="home-search-input"
                    className="w-full rounded-xl bg-transparent py-2.5 pl-3 pr-9 text-xs font-semibold text-brand-ivory outline-none placeholder:text-brand-muted"
                  />
                </div>
                <button type="submit" className="btn-gold shrink-0 px-5 py-2.5 text-xs">
                  بحث
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs font-semibold text-brand-muted">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-brand-gold" />
                  {loc.address}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-brand-leaf" />
                  {openStatus.label} — {openStatus.detail}
                </span>
              </div>
            </div>

            {/* RTL End (Left): Seamless Bright Fruit Juice Showcase Visual */}
            <div className="relative flex justify-center lg:col-span-6">
              <div className="relative w-full max-w-lg overflow-hidden rounded-3xl">
                <img
                  src="/images/hero-juices.png"
                  alt="تشكيلة عصائر طبيعية طازجة — عرض ترحيبي لعصائر الأمير"
                  className="mx-auto h-auto w-full object-contain mix-blend-multiply drop-shadow-[0_18px_28px_rgba(242,122,26,0.18)]"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================
          SECTION 2: CRISP WHITE WELCOME / ABOUT SPLIT BAND (Reference Mid)
      ================================================================= */}
      <section className="mx-auto max-w-6xl px-4">
        <div className="grid items-center gap-8 rounded-3xl bg-white lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-6">
            <span className="text-sm font-extrabold text-brand-ivory">
              مرحباً بكم في {id.name_ar}
            </span>
            <h2 className="text-2xl font-extrabold leading-snug text-brand-gold-dark sm:text-3xl">
              عصائر طبيعية، كوكتيلات طازجة، وخلطات خاصة محضّرة يومياً في صنعاء
            </h2>
            <p className="text-sm leading-loose text-brand-muted sm:text-base">
              {pages.about_body.split('\n')[0]}
            </p>
            <div className="pt-2">
              <Link href="/about" className="btn-gold px-7">
                <span>اقرأ المزيد</span>
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="flex justify-center lg:col-span-6">
            <img
              src="/images/welcome-fruits.png"
              alt="سلة فواكه طازجة وزجاجات عصائر طبيعية"
              loading="lazy"
              className="mx-auto w-full max-w-md object-contain mix-blend-multiply"
            />
          </div>
        </div>
      </section>

      {/* ================================================================
          SECTION 3: ACTIVE OFFERS ONLY (FR-005: expired never appear)
      ================================================================= */}
      {activeOffers.length > 0 && (
        <section className="mx-auto max-w-6xl space-y-5 px-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-xl font-extrabold text-brand-ivory sm:text-2xl">
              <Tag className="h-5 w-5 text-brand-gold" />
              <span>العروض الحالية</span>
            </h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {activeOffers.map((offer) => (
              <div
                key={offer.id}
                className="card-luxury flex flex-col justify-between gap-4 border-orange-200 bg-gradient-to-l from-brand-surface via-white to-white p-6"
              >
                <div>
                  <span className="inline-block rounded-full bg-brand-gold px-3.5 py-1 text-xs font-extrabold text-white shadow-sm">
                    {offer.discount_type === 'percentage'
                      ? `خصم ${offer.discount_value}%`
                      : offer.discount_type === 'fixed_amount'
                      ? `خصم ${offer.discount_value} ${currency.symbol}`
                      : `سعر خاص ${offer.discount_value} ${currency.symbol}`}
                  </span>
                  <h3 className="mt-3 text-lg font-extrabold text-brand-ivory">{offer.title}</h3>
                  {offer.description && (
                    <p className="mt-1 text-sm text-brand-muted">{offer.description}</p>
                  )}
                </div>
                <div className="flex items-center justify-between text-xs font-semibold text-brand-muted">
                  <span>يسري حتى: {formatDateTimeAden(offer.ends_at)}</span>
                  <Link href="/menu" className="font-extrabold text-brand-gold-dark hover:underline">
                    تسوق العرض ←
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ================================================================
          SECTION 4: CATEGORIES SHOWCASE
      ================================================================= */}
      <section className="mx-auto max-w-6xl space-y-5 px-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-extrabold text-brand-ivory sm:text-2xl">أقسام القائمة</h2>
            <p className="mt-0.5 text-xs text-brand-muted">اختر القسم المفضل واستعرض الأصناف المتاحة</p>
          </div>
          <Link
            href="/menu"
            className="inline-flex items-center gap-1 text-xs font-extrabold text-brand-gold-dark hover:underline"
          >
            <span>عرض الكل</span>
            <ArrowLeft className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div
          data-testid="home-categories-grid"
          className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5"
        >
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/category/${encodeURIComponent(cat.slug)}`}
              className="card-luxury group flex flex-col items-center justify-center gap-2.5 p-5 text-center transition-all hover:-translate-y-0.5 hover:border-brand-gold hover:bg-brand-surface/70"
            >
              {cat.image_url ? (
                <img
                  src={cat.image_url}
                  alt={cat.name_ar}
                  className="h-14 w-14 rounded-2xl object-cover shadow-sm"
                />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-surface text-brand-gold transition-colors group-hover:bg-brand-gold group-hover:text-white">
                  <Crown className="h-6 w-6" />
                </div>
              )}
              <span className="text-sm font-extrabold text-brand-ivory group-hover:text-brand-gold-dark">
                {cat.name_ar}
              </span>
              <span className="rounded-full bg-brand-surface px-2.5 py-0.5 text-[11px] font-bold text-brand-muted">
                {cat.published_product_count ?? 0} صنف منشور
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* ================================================================
          SECTION 5: FEATURED / POPULAR PRODUCTS
      ================================================================= */}
      <section className="mx-auto max-w-6xl space-y-5 px-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-brand-ivory sm:text-2xl">
            الأصناف المميزة والأكثر طلباً
          </h2>
          <Link
            href="/menu"
            className="inline-flex items-center gap-1 text-xs font-extrabold text-brand-gold-dark hover:underline"
          >
            <span>تصفح القائمة كاملة</span>
            <ArrowLeft className="h-3.5 w-3.5" />
          </Link>
        </div>

        {showcaseProducts.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {showcaseProducts.map((product) => (
              <ProductCard key={product.id} product={product} currency={currency} />
            ))}
          </div>
        ) : (
          <div className="card-luxury bg-gradient-to-br from-white to-brand-surface p-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-gold/15 text-brand-gold">
              <Crown className="h-8 w-8" />
            </div>
            <h3 className="mt-3 text-base font-extrabold text-brand-ivory">
              جاري تجهيز القائمة المعتمدة قريباً
            </h3>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-brand-muted">
              جميع الأصناف الأولية محفوظة كمسودات بانتظار اعتماد الأسعار والصور الأصلية من لوحة الإدارة.
              يمكنك التواصل معنا مباشرة عبر واتساب للاستفسار والطلب.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {whatsappContacts.map((c) => (
                <a
                  key={c.id}
                  href={`https://wa.me/${c.phone_e164.replace('+', '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-outline-gold text-xs"
                >
                  <MessageCircle className="h-4 w-4 text-emerald-600" />
                  <span>{c.label}</span>
                </a>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* ================================================================
          SECTION 5B: LATEST PRODUCTS (أحدث المنتجات)
      ================================================================= */}
      {latestProducts.length > 0 && (
        <section className="mx-auto max-w-6xl space-y-5 px-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-extrabold text-brand-ivory sm:text-2xl">
              أحدث المنتجات
            </h2>
            <Link
              href="/menu"
              className="inline-flex items-center gap-1 text-xs font-extrabold text-brand-gold-dark hover:underline"
            >
              <span>عرض جميع الأصناف ({allPublished.length})</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {latestProducts.map((product) => (
              <ProductCard key={product.id} product={product} currency={currency} />
            ))}
          </div>
        </section>
      )}

      {/* ================================================================
          SECTION 6: QUALITY & WHATSAPP WAVE BANNER (Reference Bottom)
      ================================================================= */}
      <section className="mx-auto max-w-6xl px-4">
        <div className="relative overflow-hidden rounded-[2rem] border border-orange-200/80 bg-gradient-to-l from-[#FFF5E6] via-white to-[#FFF5E6] px-6 py-10 text-center shadow-card sm:px-12">
          {/* Decorative side citrus curves matching reference bottom */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-14 -top-10 h-44 w-44 rounded-full bg-gradient-to-br from-brand-gold to-brand-gold-light opacity-85 blur-[2px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-12 -left-14 h-44 w-44 rounded-full bg-gradient-to-tr from-brand-gold-dark to-brand-gold opacity-85 blur-[2px]"
          />

          <div className="relative mx-auto max-w-2xl space-y-5">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-surface text-brand-gold shadow-sm">
              <Crown className="h-6 w-6" />
            </div>
            <div className="text-xs font-extrabold tracking-widest text-brand-gold-dark">
              {id.name_en.toUpperCase()}
            </div>
            <h2 className="text-xl font-extrabold text-brand-ivory sm:text-2xl">
              نعمل وفق أعلى معايير الجودة والطزاجة اليومية لخدمتكم
            </h2>
            <p className="text-sm text-brand-muted">
              كوّن سلتك بسهولة ثم أرسل طلبك المنظّم مباشرة عبر أي من رقمَي واتساب المعتمدَين.
            </p>

            <div className="grid gap-3 pt-2 sm:grid-cols-3">
              <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-orange-100 bg-white/90 p-3.5 shadow-sm">
                <Leaf className="h-5 w-5 text-brand-leaf" />
                <span className="text-xs font-extrabold text-brand-ivory">فواكه طبيعية طازجة</span>
              </div>
              <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-orange-100 bg-white/90 p-3.5 shadow-sm">
                <Award className="h-5 w-5 text-brand-gold" />
                <span className="text-xs font-extrabold text-brand-ivory">جودة وتحضير فوري</span>
              </div>
              <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-orange-100 bg-white/90 p-3.5 shadow-sm">
                <Truck className="h-5 w-5 text-sky-600" />
                <span className="text-xs font-extrabold text-brand-ivory">توصيل واستلام سريع</span>
              </div>
            </div>

            {whatsappContacts.length > 0 && (
              <div className="flex flex-wrap justify-center gap-3 pt-3">
                {whatsappContacts.map((c) => (
                  <a
                    key={c.id}
                    href={`https://wa.me/${c.phone_e164.replace('+', '')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition-colors hover:bg-emerald-700"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>{c.label}</span>
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
