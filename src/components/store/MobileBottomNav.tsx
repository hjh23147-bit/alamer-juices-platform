'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, UtensilsCrossed, ShoppingBag, PhoneCall } from 'lucide-react';
import { useCart } from '@/components/shared/CartProvider';

export function MobileBottomNav() {
  const pathname = usePathname();
  const { totalCount } = useCart();

  const items = [
    { href: '/', label: 'الرئيسية', icon: Home },
    { href: '/menu', label: 'القائمة', icon: UtensilsCrossed },
    { href: '/cart', label: 'السلة', icon: ShoppingBag, badge: totalCount },
    { href: '/contact', label: 'اتصل بنا', icon: PhoneCall },
  ];

  return (
    <nav
      aria-label="التنقل السريع للهاتف"
      className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-orange-100 bg-white/95 px-2 py-1.5 shadow-[0_-6px_24px_-10px_rgba(22,58,95,0.14)] backdrop-blur-md md:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-4 gap-1">
        {items.map((item) => {
          const Icon = item.icon;
          const active =
            pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-bold transition-colors ${
                active
                  ? 'bg-brand-surface text-brand-gold-dark'
                  : 'text-brand-muted hover:text-brand-ivory'
              }`}
            >
              <div className="relative">
                <Icon className="h-5 w-5" />
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    data-testid="mobile-cart-badge"
                    className="absolute -left-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-gold px-1 text-[10px] font-extrabold text-white"
                  >
                    {item.badge}
                  </span>
                )}
              </div>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
