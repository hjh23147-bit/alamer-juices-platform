'use client';

import { Crown } from 'lucide-react';

interface BrandLogoProps {
  logoUrl?: string | null;
  nameAr: string;
  nameEn?: string;
  compact?: boolean;
}

export function BrandLogo({ logoUrl, nameAr, nameEn, compact = false }: BrandLogoProps) {
  return (
    <div className="flex items-center gap-2.5">
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={nameAr}
          className={`${compact ? 'h-9 w-9' : 'h-11 w-11'} rounded-2xl border border-orange-200 object-cover shadow-sm`}
        />
      ) : (
        <div
          className={`${compact ? 'h-9 w-9' : 'h-11 w-11'} flex shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-gold-light via-brand-gold to-brand-gold-dark text-white shadow-gold`}
          aria-hidden="true"
        >
          <Crown className={compact ? 'h-5 w-5' : 'h-6 w-6'} />
        </div>
      )}
      <div className="min-w-0 leading-tight">
        <div className={`${compact ? 'text-sm' : 'text-base sm:text-lg'} truncate font-extrabold text-brand-ivory`}>
          {nameAr}
        </div>
        {nameEn && !compact && (
          <div className="truncate text-[11px] font-bold tracking-wide text-brand-gold">
            {nameEn}
          </div>
        )}
      </div>
    </div>
  );
}
