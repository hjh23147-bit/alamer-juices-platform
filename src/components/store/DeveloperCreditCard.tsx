'use client';

import { useState } from 'react';
import { Code2, ExternalLink, Globe, Sparkles } from 'lucide-react';
import { type DeveloperProfileSettings } from '@/services/settings.service';

interface DeveloperCreditCardProps {
  profile: DeveloperProfileSettings;
  variant?: 'full' | 'embedded';
}

function getSafeExternalUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function DeveloperCreditCard({
  profile,
  variant = 'embedded',
}: DeveloperCreditCardProps) {
  const [lang, setLang] = useState<'ar' | 'en'>('ar');
  const [imgFailed, setImgFailed] = useState(false);

  const safePortfolioUrl = getSafeExternalUrl(profile.portfolio_url);
  const showAvatar = Boolean(profile.avatar_url && profile.avatar_url.trim().length > 0 && !imgFailed);

  const isEn = lang === 'en';

  return (
    <section
      data-testid="developer-credit-card"
      dir={isEn ? 'ltr' : 'rtl'}
      className="card-luxury relative overflow-hidden border-orange-200/90 bg-gradient-to-br from-white via-[#FFFDF9] to-[#FFF4E4] p-6 sm:p-8"
    >
      {/* Subtle citrus identity accents matching Alamer Juices */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-14 -top-14 h-40 w-40 rounded-full bg-brand-gold/15 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -right-14 h-44 w-44 rounded-full bg-brand-gold-light/20 blur-2xl"
      />

      <div className="relative space-y-6">
        {/* Top bar: section badge + AR/EN toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-brand-surface px-3.5 py-1 text-xs font-extrabold text-brand-gold-dark">
            <Code2 className="h-3.5 w-3.5 text-brand-gold" />
            <span>{isEn ? 'Platform Developer' : 'مطور المنصة والتطبيق'}</span>
          </span>

          <div
            role="group"
            aria-label={isEn ? 'Switch language' : 'تبديل اللغة'}
            className="inline-flex items-center gap-1 rounded-full border border-orange-200 bg-white p-0.5 text-xs font-bold shadow-xs"
          >
            <button
              type="button"
              data-testid="dev-lang-ar"
              onClick={() => setLang('ar')}
              className={`rounded-full px-3 py-1 transition-colors ${
                !isEn ? 'bg-brand-gold text-white' : 'text-brand-muted hover:text-brand-ivory'
              }`}
            >
              العربية
            </button>
            <button
              type="button"
              data-testid="dev-lang-en"
              onClick={() => setLang('en')}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 transition-colors ${
                isEn ? 'bg-brand-gold text-white' : 'text-brand-muted hover:text-brand-ivory'
              }`}
            >
              <Globe className="h-3 w-3" />
              <span>EN</span>
            </button>
          </div>
        </div>

        {/* Profile Card Body */}
        <div
          className={`flex flex-col items-center gap-6 text-center sm:flex-row sm:items-start ${
            isEn ? 'sm:text-left' : 'sm:text-right'
          }`}
        >
          {/* Developer Photo (from portfolio/admin) or Branded Monogram Fallback */}
          <div className="relative shrink-0">
            <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-3xl border-2 border-brand-gold/40 bg-gradient-to-br from-brand-gold-light via-brand-gold to-brand-gold-dark text-white shadow-gold sm:h-28 sm:w-28">
              {showAvatar ? (
                <img
                  src={profile.avatar_url}
                  alt={`${profile.name_ar} — ${profile.name_en}`}
                  loading="lazy"
                  onError={() => setImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center justify-center">
                  <Code2 className="h-9 w-9 text-white/95" />
                  <span className="mt-1 font-mono text-xs font-extrabold tracking-widest text-white">
                    WN
                  </span>
                </div>
              )}
            </div>
            <span
              aria-hidden="true"
              className="absolute -bottom-1.5 -left-1.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-brand-ivory text-brand-gold-light shadow-sm"
            >
              <Sparkles className="h-3.5 w-3.5" />
            </span>
          </div>

          {/* Identity & Approved Credit Copy */}
          <div className="min-w-0 flex-1 space-y-3">
            <p className="text-xs font-bold text-brand-muted">
              {isEn ? 'This platform was developed by' : 'تم تطوير هذه المنصة بواسطة'}
            </p>

            <div>
              <h2 className="text-2xl font-extrabold text-brand-ivory sm:text-3xl">
                {isEn ? profile.name_en : profile.name_ar}
              </h2>
              <p className="mt-0.5 text-sm font-bold text-brand-gold-dark">
                {isEn ? profile.name_ar : profile.name_en}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <span className="rounded-full border border-orange-200 bg-white px-3 py-1 text-xs font-bold text-brand-ivory">
                {isEn ? profile.role_en : profile.role_ar}
              </span>
              {variant === 'full' && (
                <span className="rounded-full border border-orange-200 bg-brand-surface px-3 py-1 text-xs font-bold text-brand-gold-dark">
                  {isEn ? profile.project_role_en : profile.project_role_ar}
                </span>
              )}
            </div>

            {safePortfolioUrl && (
              <div className="space-y-3 pt-2">
                <div className="rounded-2xl border border-orange-100 bg-white/90 px-4 py-3 text-xs">
                  <div className="font-bold text-brand-muted">
                    {isEn
                      ? 'Visit official portfolio and projects:'
                      : 'لزيارة الملف التعريفي والأعمال:'}
                  </div>
                  <a
                    href={safePortfolioUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    dir="ltr"
                    data-testid="developer-portfolio-text-link"
                    className="mt-1 inline-block max-w-full break-all font-mono text-xs font-bold text-brand-gold-dark hover:underline"
                  >
                    {safePortfolioUrl}
                  </a>
                </div>

                <div>
                  <a
                    href={safePortfolioUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="developer-portfolio-btn"
                    className="btn-gold inline-flex items-center gap-2 px-6 py-3 text-sm"
                  >
                    <span>{isEn ? 'Visit Portfolio' : 'زيارة الملف الشخصي'}</span>
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
