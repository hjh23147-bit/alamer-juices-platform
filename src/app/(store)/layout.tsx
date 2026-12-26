import { StoreHeader } from '@/components/store/StoreHeader';
import { StoreFooter } from '@/components/store/StoreFooter';
import { MobileBottomNav } from '@/components/store/MobileBottomNav';
import { evaluateStoreOpenStatus } from '@/lib/utils/arabic';
import { getStoreSettings, listWhatsAppContacts } from '@/services/settings.service';

export const dynamic = 'force-dynamic';

export default async function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [settings, whatsappContacts] = await Promise.all([
    getStoreSettings(),
    listWhatsAppContacts(true),
  ]);
  const openStatus = evaluateStoreOpenStatus(settings.working_hours);

  return (
    <div className="flex min-h-screen flex-col">
      <StoreHeader
        nameAr={settings.store_identity.name_ar}
        nameEn={settings.store_identity.name_en}
        logoUrl={settings.store_identity.logo_url}
        isOpen={openStatus.isOpen}
        openLabel={openStatus.label}
      />
      <main className="flex-1 pb-20 md:pb-8">{children}</main>
      <StoreFooter
        settings={settings}
        whatsappContacts={whatsappContacts}
        openDetail={openStatus.detail}
      />
      <MobileBottomNav />
    </div>
  );
}
