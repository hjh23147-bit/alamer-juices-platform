import { NextRequest } from 'next/server';
import { z } from 'zod';
import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';
import { requireAdminAuth } from '@/lib/security/session';
import {
  getStoreSettings,
  type StoreSettingsBundle,
  updateStoreSetting,
} from '@/services/settings.service';

const safeHttpUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) => {
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        return false;
      }
    },
    { message: 'يجب إدخال رابط صحيح يبدأ بـ https:// أو http://' }
  );

const safeAvatarUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) => {
      if (val === '') return true;
      if (val.startsWith('/api/media/') || val.startsWith('/images/')) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'رابط صورة المطور يجب أن يكون صورة مرفوعة أو رابط https:// صالح.' }
  );

const developerProfileSchema = z.object({
  name_ar: z.string().trim().min(2).max(120),
  name_en: z.string().trim().min(2).max(120),
  role_ar: z.string().trim().min(2).max(160),
  role_en: z.string().trim().min(2).max(160),
  project_role_ar: z.string().trim().min(2).max(160).default('مطور ومهندس المشروع'),
  project_role_en: z.string().trim().min(2).max(160).default('Project Developer & Software Engineer'),
  portfolio_url: safeHttpUrlSchema,
  avatar_url: safeAvatarUrlSchema.default(''),
});

const patchSettingSchema = z.object({
  key: z.enum([
    'store_identity',
    'currency_config',
    'location_and_contact',
    'working_hours',
    'order_and_delivery',
    'payment_methods',
    'content_pages',
    'developer_profile',
  ]),
  value: z.unknown(),
});

export async function GET(request: NextRequest) {
  const auth = await requireAdminAuth(request, 'settings.read');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const settings = await getStoreSettings();
    return jsonNoStore({ settings });
  } catch (err) {
    return handleApiError(err, 'تعذر جلب إعدادات المتجر.');
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminAuth(request, 'settings.write');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const body = await request.json();
    const parsed = patchSettingSchema.parse(body);
    const validatedValue =
      parsed.key === 'developer_profile'
        ? developerProfileSchema.parse(parsed.value)
        : parsed.value;
    const settings = await updateStoreSetting({
      key: parsed.key as keyof StoreSettingsBundle,
      value: validatedValue,
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
    });
    return jsonNoStore({ settings });
  } catch (err) {
    return handleApiError(err, 'تعذر حفظ الإعدادات.');
  }
}
