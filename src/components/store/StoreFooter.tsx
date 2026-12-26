import Link from 'next/link';
import { MapPin, Clock, Instagram, ShieldCheck, Crown, Code2 } from 'lucide-react';
import { type StoreSettingsBundle, type WhatsAppContact } from '@/services/settings.service';

interface StoreFooterProps {
  settings: StoreSettingsBundle;
  whatsappContacts: WhatsAppContact[];
  openDetail: string;
}

export function StoreFooter({ settings, whatsappContacts, openDetail }: StoreFooterProps) {
  const { store_identity: id, location_and_contact: loc, developer_profile: dev } = settings;

  return (
    <footer className="no-print relative mt-16 overflow-hidden border-t border-orange-100 bg-gradient-to-b from-brand-surface via-[#FFF4E2] to-[#FFECD0] pb-24 pt-12 md:pb-10">
      {/* Subtle citrus wave accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-20 bottom-0 h-56 w-56 rounded-full bg-brand-gold/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 top-0 h-56 w-56 rounded-full bg-brand-gold-light/20 blur-3xl"
      />

      <div className="relative mx-auto grid max-w-6xl gap-8 px-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-gold-light to-brand-gold-dark text-white shadow-sm">
              <Crown className="h-5 w-5" />
            </span>
            <h3 className="text-lg font-extrabold text-brand-ivory">
              {id.name_ar}
            </h3>
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-brand-muted">{id.tagline}</p>
          {id.instagram_url && (
            <a
              href={id.instagram_url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-2 rounded-full border border-orange-200 bg-white px-4 py-2 text-xs font-bold text-brand-gold-dark shadow-sm hover:bg-brand-surface"
            >
              <Instagram className="h-4 w-4 text-brand-gold" />
              <span>{id.instagram_handle || '@alamer4juice'}</span>
            </a>
          )}
        </div>

        <div>
          <h4 className="text-sm font-extrabold text-brand-ivory">الموقع وساعات العمل</h4>
          <div className="mt-3 space-y-2.5 text-sm text-brand-muted">
            <p className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" />
              <span>{loc.address}</span>
            </p>
            <p className="flex items-start gap-2">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" />
              <span>{openDetail}</span>
            </p>
          </div>
        </div>

        <div>
          <h4 className="text-sm font-extrabold text-brand-ivory">أرقام الطلبات عبر واتساب</h4>
          <div className="mt-3 space-y-2">
            {whatsappContacts.length > 0 ? (
              whatsappContacts.map((c) => (
                <a
                  key={c.id}
                  href={`https://wa.me/${c.phone_e164.replace('+', '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block rounded-2xl border border-orange-200/80 bg-white px-3.5 py-2.5 text-xs font-bold text-brand-ivory shadow-sm transition-colors hover:border-brand-gold"
                >
                  <div className="text-brand-gold-dark">{c.label}</div>
                  <div dir="ltr" className="mt-0.5 text-end font-mono text-brand-muted">
                    {c.phone_e164}
                  </div>
                </a>
              ))
            ) : (
              <p className="text-xs text-brand-muted">لا توجد أرقام واتساب مفعّلة حالياً.</p>
            )}
          </div>
        </div>

        <div>
          <h4 className="text-sm font-extrabold text-brand-ivory">روابط مهمة</h4>
          <ul className="mt-3 space-y-2 text-sm font-medium text-brand-muted">
            <li>
              <Link href="/menu" className="hover:text-brand-gold-dark">
                قائمة المنتجات
              </Link>
            </li>
            <li>
              <Link href="/about" className="hover:text-brand-gold-dark">
                من نحن
              </Link>
            </li>
            <li>
              <Link href="/contact" className="hover:text-brand-gold-dark">
                اتصل بنا
              </Link>
            </li>
            <li>
              <Link href="/policies" className="hover:text-brand-gold-dark">
                سياسات التوصيل والخصوصية
              </Link>
            </li>
            <li>
              <Link href="/app-info" data-testid="footer-app-info-link" className="hover:text-brand-gold-dark">
                معلومات التطبيق
              </Link>
            </li>
            <li>
              <Link
                href="/developer"
                data-testid="footer-developer-link"
                className="inline-flex items-center gap-1.5 font-bold text-brand-gold-dark hover:underline"
              >
                <Code2 className="h-3.5 w-3.5 text-brand-gold" />
                <span>عن المطور</span>
              </Link>
            </li>
            <li className="pt-2">
              <Link
                href="/admin/login"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-muted hover:text-brand-gold-dark"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-brand-gold" />
                <span>لوحة الإدارة</span>
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="relative mx-auto mt-10 flex max-w-6xl flex-col items-center justify-between gap-2 border-t border-orange-200/70 px-4 pt-6 text-center text-xs font-medium text-brand-muted sm:flex-row">
        <span>
          © {new Date().getFullYear()} {id.name_ar} – {id.name_en}. جميع الحقوق محفوظة.
        </span>
        <Link
          href="/developer"
          className="inline-flex items-center gap-1.5 font-bold text-brand-ivory hover:text-brand-gold-dark"
        >
          <span>تم تطوير المنصة بواسطة</span>
          <span className="text-brand-gold-dark">{dev.name_ar}</span>
        </Link>
      </div>
    </footer>
  );
}
