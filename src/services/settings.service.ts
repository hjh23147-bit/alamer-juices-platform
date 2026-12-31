import { isDatabaseUnavailableError, query, withTransaction } from '@/lib/db/pool';
import { getFallbackWhatsAppContacts } from '@/lib/catalog/fallback';
import { type WorkingHoursConfig } from '@/lib/utils/arabic';
import { recordAuditLog } from './audit.service';

export interface StoreIdentitySettings {
  name_ar: string;
  name_en: string;
  tagline: string;
  logo_url: string;
  favicon_url: string;
  instagram_handle: string;
  instagram_url: string;
  hero_announcement: string;
  hero_cta_menu: string;
  hero_cta_whatsapp: string;
  primary_color: string;
  accent_color: string;
  text_color: string;
}

export interface CurrencySettings {
  code: string;
  symbol: string;
  decimals: number;
}

export interface LocationContactSettings {
  address: string;
  map_url: string;
  phone_display: string;
  email: string;
  timezone: string;
}

export interface OrderDeliverySettings {
  minimum_order: number;
  pickup_enabled: boolean;
  delivery_enabled: boolean;
  free_delivery_enabled: boolean;
  free_delivery_threshold: number;
  delivery_instructions: string;
  pickup_instructions: string;
}

export interface PaymentMethodSetting {
  id: string;
  label: string;
  instructions: string;
  is_active: boolean;
}

export interface ContentPagesSettings {
  about_title: string;
  about_body: string;
  delivery_policy: string;
  cancellation_policy: string;
  replacement_policy: string;
  privacy_policy: string;
  checkout_privacy_notice: string;
}

export interface DeveloperProfileSettings {
  name_ar: string;
  name_en: string;
  role_ar: string;
  role_en: string;
  project_role_ar: string;
  project_role_en: string;
  portfolio_url: string;
  avatar_url: string;
}

export interface StoreSettingsBundle {
  store_identity: StoreIdentitySettings;
  currency_config: CurrencySettings;
  location_and_contact: LocationContactSettings;
  working_hours: WorkingHoursConfig;
  order_and_delivery: OrderDeliverySettings;
  payment_methods: PaymentMethodSetting[];
  content_pages: ContentPagesSettings;
  developer_profile: DeveloperProfileSettings;
}

export const DEFAULT_SETTINGS: StoreSettingsBundle = {
  store_identity: {
    name_ar: 'عصائر الأمير',
    name_en: 'Alamer Juices',
    tagline: 'عصائر طبيعية، كوكتيلات طازجة، خلطات مميزة، سندويشات ووجبات خفيفة.',
    logo_url: '',
    favicon_url: '',
    instagram_handle: '@alamer4juice',
    instagram_url: 'https://www.instagram.com/alamer4juice/',
    hero_announcement: 'أهلاً بكم في منصة عصائر الأمير — اطلبوا عصائركم الطازجة وأرسلوا الطلب عبر واتساب',
    hero_cta_menu: 'تصفح القائمة',
    hero_cta_whatsapp: 'اطلب عبر واتساب',
    primary_color: '#FFFFFF',
    accent_color: '#F27A1A',
    text_color: '#163A5F',
  },
  currency_config: {
    code: 'YER',
    symbol: 'ر.ي',
    decimals: 0,
  },
  location_and_contact: {
    address: 'صنعاء – الأصبحي – شارع المقالح – بالقرب من الشلال مول',
    map_url: '',
    phone_display: '+967776655876 / +967777467577',
    email: '',
    timezone: 'Asia/Aden',
  },
  working_hours: {
    mode: 'schedule',
    display_note: 'ساعات العمل قابلة للتعديل من لوحة الإدارة',
    is_24_hours: true,
    force_closed: false,
    schedule: {
      saturday: { open: '00:00', close: '23:59', closed: false },
      sunday: { open: '00:00', close: '23:59', closed: false },
      monday: { open: '00:00', close: '23:59', closed: false },
      tuesday: { open: '00:00', close: '23:59', closed: false },
      wednesday: { open: '00:00', close: '23:59', closed: false },
      thursday: { open: '00:00', close: '23:59', closed: false },
      friday: { open: '00:00', close: '23:59', closed: false },
    },
  },
  order_and_delivery: {
    minimum_order: 0,
    pickup_enabled: true,
    delivery_enabled: true,
    free_delivery_enabled: false,
    free_delivery_threshold: 0,
    delivery_instructions: 'يتم التوصيل للمناطق المفعّلة وتظهر الرسوم قبل تأكيد الطلب.',
    pickup_instructions: 'الاستلام من المحل مجاني بالكامل.',
  },
  payment_methods: [
    {
      id: 'cash_on_delivery',
      label: 'الدفع نقداً عند الاستلام',
      instructions: 'ادفع نقداً للمندوب أو عند الاستلام من المحل.',
      is_active: true,
    },
    {
      id: 'direct_at_store',
      label: 'الدفع المباشر في المحل',
      instructions: 'عند اختيار الاستلام من المحل.',
      is_active: true,
    },
  ],
  content_pages: {
    about_title: 'قصة عصائر الأمير',
    about_body: 'نقدّم عصائر طبيعية وكوكتيلات طازجة وخلطات مميزة وسندويشات ووجبات خفيفة في صنعاء.',
    delivery_policy: 'تظهر رسوم التوصيل حسب المنطقة قبل تأكيد الطلب، والاستلام من المحل بدون رسوم.',
    cancellation_policy: 'لا يُعتبر الطلب مؤكداً إلا بعد تأكيده من فريق المحل عبر واتساب.',
    replacement_policy: 'يرجى التواصل عبر واتساب فور الاستلام عند وجود أي ملاحظة.',
    privacy_policy: 'نجمع فقط البيانات الضرورية لإتمام الطلب والتواصل بشأنه ولا نعرضها علناً.',
    checkout_privacy_notice: 'تُستخدم بياناتك (الاسم، الهاتف، والعنوان) فقط لتجهيز الطلب والتواصل معك بشأنه.',
  },
  developer_profile: {
    name_ar: 'م. وسام النظاري',
    name_en: 'Wesam Al-Nadhari',
    role_ar: 'مطور المنصة والتطبيق',
    role_en: 'Platform & Application Developer',
    project_role_ar: 'مطور ومهندس المشروع',
    project_role_en: 'Project Developer & Software Engineer',
    portfolio_url: 'https://wesamportfolio-apc1w4s0a-wesam4.vercel.app/',
    avatar_url: '',
  },
};

export async function getStoreSettings(): Promise<StoreSettingsBundle> {
  try {
    const res = await query<{ key: string; value: unknown }>(
      `SELECT key, value FROM store_settings`
    );
    const map = new Map<string, unknown>();
    for (const row of res.rows) {
      map.set(row.key, row.value);
    }

    return {
      store_identity: {
        ...DEFAULT_SETTINGS.store_identity,
        ...((map.get('store_identity') as Partial<StoreIdentitySettings>) ?? {}),
      },
      currency_config: {
        ...DEFAULT_SETTINGS.currency_config,
        ...((map.get('currency_config') as Partial<CurrencySettings>) ?? {}),
      },
      location_and_contact: {
        ...DEFAULT_SETTINGS.location_and_contact,
        ...((map.get('location_and_contact') as Partial<LocationContactSettings>) ?? {}),
      },
      working_hours: {
        ...DEFAULT_SETTINGS.working_hours,
        ...((map.get('working_hours') as Partial<WorkingHoursConfig>) ?? {}),
      },
      order_and_delivery: {
        ...DEFAULT_SETTINGS.order_and_delivery,
        ...((map.get('order_and_delivery') as Partial<OrderDeliverySettings>) ?? {}),
      },
      payment_methods: Array.isArray(map.get('payment_methods'))
        ? (map.get('payment_methods') as PaymentMethodSetting[])
        : DEFAULT_SETTINGS.payment_methods,
      content_pages: {
        ...DEFAULT_SETTINGS.content_pages,
        ...((map.get('content_pages') as Partial<ContentPagesSettings>) ?? {}),
      },
      developer_profile: {
        ...DEFAULT_SETTINGS.developer_profile,
        ...((map.get('developer_profile') as Partial<DeveloperProfileSettings>) ?? {}),
      },
    };
  } catch (err) {
    if (isDatabaseUnavailableError(err)) {
      return DEFAULT_SETTINGS;
    }
    throw err;
  }
}

const ALLOWED_SETTING_KEYS = new Set<keyof StoreSettingsBundle>([
  'store_identity',
  'currency_config',
  'location_and_contact',
  'working_hours',
  'order_and_delivery',
  'payment_methods',
  'content_pages',
  'developer_profile',
]);

export async function updateStoreSetting(params: {
  key: keyof StoreSettingsBundle;
  value: unknown;
  actorUserId: string;
  actorEmail: string;
}): Promise<StoreSettingsBundle> {
  if (!ALLOWED_SETTING_KEYS.has(params.key)) {
    throw new Error('مفتاح الإعداد غير صالح.');
  }

  const beforeRes = await query<{ value: unknown }>(
    `SELECT value FROM store_settings WHERE key = $1`,
    [params.key]
  );

  await query(
    `INSERT INTO store_settings (key, value, is_public, updated_by, updated_at)
     VALUES ($1, $2::jsonb, TRUE, $3, NOW())
     ON CONFLICT (key) DO UPDATE
       SET value = EXCLUDED.value,
           updated_by = EXCLUDED.updated_by,
           updated_at = NOW()`,
    [params.key, JSON.stringify(params.value), params.actorUserId]
  );

  await recordAuditLog({
    actorUserId: params.actorUserId,
    actorEmail: params.actorEmail,
    action: 'settings.update',
    entityType: 'store_settings',
    entityId: params.key,
    beforeData: beforeRes.rows[0]?.value ?? null,
    afterData: params.value,
  });

  return getStoreSettings();
}

export interface WhatsAppContact {
  id: string;
  label: string;
  phone_e164: string;
  is_active: boolean;
  is_default: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export async function listWhatsAppContacts(activeOnly = false): Promise<WhatsAppContact[]> {
  try {
    const sql = activeOnly
      ? `SELECT * FROM whatsapp_contacts WHERE is_active = TRUE ORDER BY is_default DESC, sort_order ASC, created_at ASC`
      : `SELECT * FROM whatsapp_contacts ORDER BY is_default DESC, sort_order ASC, created_at ASC`;
    const res = await query<WhatsAppContact>(sql);
    return res.rows;
  } catch (err) {
    if (activeOnly && isDatabaseUnavailableError(err)) {
      return getFallbackWhatsAppContacts();
    }
    throw err;
  }
}

export async function createWhatsAppContact(
  data: {
    label: string;
    phone_e164: string;
    is_active: boolean;
    is_default: boolean;
    sort_order: number;
  },
  actor: { id: string; email: string }
): Promise<WhatsAppContact> {
  const created = await withTransaction(async (client) => {
    if (data.is_default) {
      await client.query(`UPDATE whatsapp_contacts SET is_default = FALSE WHERE is_default = TRUE`);
    }
    const res = await client.query<WhatsAppContact>(
      `INSERT INTO whatsapp_contacts (label, phone_e164, is_active, is_default, sort_order)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [data.label, data.phone_e164, data.is_active, data.is_default, data.sort_order]
    );
    return res.rows[0]!;
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: 'whatsapp_contact.create',
    entityType: 'whatsapp_contacts',
    entityId: created.id,
    afterData: created,
  });

  return created;
}

export async function updateWhatsAppContact(
  id: string,
  data: Partial<{
    label: string;
    phone_e164: string;
    is_active: boolean;
    is_default: boolean;
    sort_order: number;
  }>,
  actor: { id: string; email: string }
): Promise<WhatsAppContact> {
  const beforeRes = await query<WhatsAppContact>(
    `SELECT * FROM whatsapp_contacts WHERE id = $1`,
    [id]
  );
  const before = beforeRes.rows[0];
  if (!before) {
    throw new Error('رقم واتساب غير موجود.');
  }

  const nextLabel = data.label ?? before.label;
  const nextPhone = data.phone_e164 ?? before.phone_e164;
  const nextActive = data.is_active ?? before.is_active;
  const nextDefault = nextActive ? (data.is_default ?? before.is_default) : false;
  const nextSort = data.sort_order ?? before.sort_order;

  const updated = await withTransaction(async (client) => {
    if (nextDefault) {
      await client.query(
        `UPDATE whatsapp_contacts SET is_default = FALSE WHERE is_default = TRUE AND id <> $1`,
        [id]
      );
    }
    const res = await client.query<WhatsAppContact>(
      `UPDATE whatsapp_contacts
       SET label = $1, phone_e164 = $2, is_active = $3, is_default = $4, sort_order = $5
       WHERE id = $6
       RETURNING *`,
      [nextLabel, nextPhone, nextActive, nextDefault, nextSort, id]
    );
    return res.rows[0]!;
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: 'whatsapp_contact.update',
    entityType: 'whatsapp_contacts',
    entityId: id,
    beforeData: before,
    afterData: updated,
  });

  return updated;
}

export async function deleteWhatsAppContact(
  id: string,
  actor: { id: string; email: string }
): Promise<void> {
  const beforeRes = await query<WhatsAppContact>(
    `SELECT * FROM whatsapp_contacts WHERE id = $1`,
    [id]
  );
  const before = beforeRes.rows[0];
  if (!before) {
    throw new Error('رقم واتساب غير موجود.');
  }
  await query(`DELETE FROM whatsapp_contacts WHERE id = $1`, [id]);

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: 'whatsapp_contact.delete',
    entityType: 'whatsapp_contacts',
    entityId: id,
    beforeData: before,
  });
}
