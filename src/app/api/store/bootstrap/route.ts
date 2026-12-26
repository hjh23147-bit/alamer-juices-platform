import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';
import { evaluateStoreOpenStatus } from '@/lib/utils/arabic';
import { listCategories, listOffers } from '@/services/catalog.service';
import { listDeliveryZones } from '@/services/delivery.service';
import { getStoreSettings, listWhatsAppContacts } from '@/services/settings.service';

export async function GET() {
  try {
    const [settings, categories, deliveryZones, whatsappContacts, activeOffers] = await Promise.all([
      getStoreSettings(),
      listCategories({ publicOnly: true }),
      listDeliveryZones(true),
      listWhatsAppContacts(true),
      listOffers(true),
    ]);

    const openStatus = evaluateStoreOpenStatus(settings.working_hours);

    return jsonNoStore({
      settings,
      openStatus,
      categories,
      deliveryZones,
      whatsappContacts,
      activeOffers,
    });
  } catch (err) {
    return handleApiError(err, 'تعذر تحميل بيانات المتجر.');
  }
}
