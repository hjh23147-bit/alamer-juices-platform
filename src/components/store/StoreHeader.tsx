'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ShoppingBag, Clock, Menu as MenuIcon, X } from 'lucide-react';
import { useState } from 'react';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { useCart } from '@/components/shared/CartProvider';

interface StoreHeaderProps {
  nameAr: string;
  nameEn: string;
  logoUrl?: string;
  isOpen: boolean;
  openLabel: string;
}

const NAV_LINKS = [
  { href: '/', label: 'الصفحة الرئيسية' },
  { href: '/menu', label: 'منتجاتنا' },
  { href: '/about', label: 'من نحن' },
  { href: '/contact', label: 'اتصل بنا' },
  { href: '/policies', label: 'السياسات' },
];

export function StoreHeader({ nameAr, nameEn, logoUrl, isOpen, openLabel }: StoreHeaderProps) {
  const pathname = usePathname();
  const { totalCount } = useCart();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="no-print sticky top-0 z-30 border-b border-orange-100/90 bg-white/90 shadow-soft backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="min-w-0">
          <BrandLogo logoUrl={logoUrl} nameAr={nameAr} nameEn={nameEn} />
        </Link>

        <nav aria-label="التنقل الرئيسي" className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((link) => {
            const active =
              pathname === link.href || (link.href !== '/' && pathname.startsWith(link.href));
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-full px-4 py-2 text-sm font-bold transition-colors ${
                  active
                    ? 'bg-brand-surface text-brand-gold-dark'
                    : 'text-brand-ivory/85 hover:bg-brand-surface/70 hover:text-brand-gold'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <span
            className={`hidden items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold sm:inline-flex ${
              isOpen
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            {openLabel}
          </span>

          <Link
            href="/cart"
            aria-label={`السلة (${totalCount})`}
            className="relative inline-flex items-center gap-2 rounded-full bg-gradient-to-l from-brand-gold-dark to-brand-gold px-4 py-2 text-sm font-bold text-white shadow-gold transition-all hover:brightness-105"
          >
            <ShoppingBag className="h-4 w-4" />
            <span className="hidden sm:inline">السلة</span>
            {totalCount > 0 && (
              <span
                data-testid="header-cart-badge"
                className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-xs font-extrabold text-brand-gold-dark"
              >
                {totalCount}
              </span>
            )}
          </Link>

          <button
            type="button"
            aria-label="فتح القائمة"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="inline-flex rounded-xl border border-orange-200 bg-brand-surface p-2 text-brand-ivory md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-orange-100 bg-brand-surface/95 px-4 py-3 md:hidden">
          <div className="mb-2.5 flex items-center gap-2 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-bold ${
                isOpen
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              {openLabel}
            </span>
          </div>
          <nav className="grid grid-cols-2 gap-2">
            {[
              ...NAV_LINKS,
              { href: '/app-info', label: 'معلومات التطبيق' },
              { href: '/developer', label: 'عن المطور' },
            ].map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-2xl border border-orange-100 bg-white px-3 py-2.5 text-center text-sm font-bold text-brand-ivory shadow-sm"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}
