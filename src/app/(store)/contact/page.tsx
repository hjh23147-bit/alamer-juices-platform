import type { Metadata } from 'next';
import { Clock, ExternalLink, Instagram, MapPin, MessageCircle } from 'lucide-react';
import { evaluateStoreOpenStatus } from '@/lib/utils/arabic';
import { getStoreSettings, listWhatsAppContacts } from '@/services/settings.service';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'اتصل بنا',
  description: 'عنوان عصائر الأمير في صنعاء، ساعات العمل، وأرقام التواصل عبر واتساب.',
};

export default async function ContactPage() {
  const [settings, whatsappContacts] = await Promise.all([
    getStoreSettings(),
    listWhatsAppContacts(true),
  ]);
  const openStatus = evaluateStoreOpenStatus(settings.working_hours);
  const { store_identity: id, location_and_contact: loc } = settings;

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 pt-6">
      <div>
        <h1 className="text-2xl font-extrabold text-brand-ivory sm:text-3xl">اتصل بنا</h1>
        <p className="mt-1 text-sm text-brand-muted">
          يسعدنا تواصلكم واستقبال طلباتكم واستفساراتكم عبر أرقام واتساب المعتمدة.
        </p>
      </div>

      {/* WhatsApp Numbers */}
      <section className="card-luxury space-y-4 p-6">
        <h2 className="text-lg font-extrabold text-brand-gold">أرقام واتساب المعتمدة</h2>
        {whatsappContacts.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {whatsappContacts.map((c, idx) => (
              <div
                key={c.id}
                data-testid={`contact-whatsapp-${idx + 1}`}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-brand-ivory">{c.label}</span>
                    {c.is_default && (
                      <span className="rounded-full bg-brand-gold px-2.5 py-0.5 text-[10px] font-bold text-white">
                        افتراضي
                      </span>
                    )}
                  </div>
                  <div dir="ltr" className="mt-2 text-end font-mono text-base font-extrabold text-emerald-700">
                    {c.phone_e164}
                  </div>
                </div>
                <a
                  href={`https://wa.me/${c.phone_e164.replace('+', '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-emerald-600 px-4 py-2.5 text-sm font-extrabold text-white shadow-sm hover:bg-emerald-700"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>محادثة واتساب</span>
                </a>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm font-semibold text-rose-700">لا توجد أرقام واتساب مفعّلة حالياً.</p>
        )}
      </section>

      {/* Location, Map, Hours, Social */}
      <div className="grid gap-4 sm:grid-cols-2">
        <section className="card-luxury space-y-3 p-6">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-brand-gold">
            <MapPin className="h-5 w-5" />
            <span>العنوان والموقع</span>
          </h2>
          <p className="text-sm leading-relaxed text-brand-ivory">{loc.address}</p>
          {loc.map_url ? (
            <a
              href={loc.map_url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-outline-gold mt-2 text-xs"
            >
              <ExternalLink className="h-4 w-4" />
              <span>فتح الموقع على الخريطة</span>
            </a>
          ) : (
            <p className="text-xs text-brand-muted">
              يمكن إضافة رابط الخريطة الدقيق من لوحة الإدارة &gt; الإعدادات.
            </p>
          )}
        </section>

        <section className="card-luxury space-y-3 p-6">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-brand-gold">
            <Clock className="h-5 w-5" />
            <span>ساعات العمل</span>
          </h2>
          <p className="text-sm font-bold text-brand-ivory">{openStatus.label}</p>
          <p className="text-xs leading-relaxed text-brand-muted">{openStatus.detail}</p>
          {settings.working_hours.display_note && (
            <p className="text-xs text-brand-muted">{settings.working_hours.display_note}</p>
          )}
          {id.instagram_url && (
            <a
              href={id.instagram_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 pt-2 text-xs font-bold text-brand-gold hover:underline"
            >
              <Instagram className="h-4 w-4" />
              <span>تابعنا على Instagram: {id.instagram_handle}</span>
            </a>
          )}
        </section>
      </div>
    </div>
  );
}
