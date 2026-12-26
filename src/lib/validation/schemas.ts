import { z } from 'zod';
import { ORDER_STATUSES } from '@/lib/utils/arabic';

export const uuidSchema = z.string().uuid('المعرف غير صالح.');

export const phoneE164Schema = z
  .string()
  .trim()
  .regex(/^\+[1-9][0-9]{7,14}$/, 'يجب إدخال رقم دولي صحيح مثل +967776655876');

export const customerPhoneSchema = z
  .string()
  .trim()
  .min(7, 'يرجى إدخال رقم هاتف صحيح.')
  .max(20, 'رقم الهاتف طويل جداً.')
  .regex(/^[0-9+\-\s()]+$/, 'رقم الهاتف يجب أن يحتوي على أرقام فقط.');

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(3, 'يرجى إدخال اسم المستخدم أو البريد الإلكتروني.')
    .max(150)
    .refine(
      (val) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val) || /^[a-zA-Z0-9._-]{3,64}$/.test(val),
      'يرجى إدخال اسم مستخدم صالح أو بريد إلكتروني صحيح.'
    ),
  password: z.string().min(1, 'يرجى إدخال كلمة المرور.').max(128),
});

export const categoryInputSchema = z.object({
  name_ar: z.string().trim().min(2, 'الاسم العربي مطلوب (حرفان على الأقل).').max(100),
  name_en: z.string().trim().max(100).optional().nullable(),
  slug: z.string().trim().max(120).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  image_url: z.string().trim().max(500).optional().nullable(),
  sort_order: z.coerce.number().int().min(0).max(9999).default(0),
  is_published: z.boolean().default(true),
  is_archived: z.boolean().default(false),
});

export const productImageSchema = z.object({
  url: z.string().trim().min(1).max(500),
  alt: z.string().trim().max(200).default(''),
  thumbUrl: z.string().trim().max(500).optional(),
});

export const productVariantInputSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, 'اسم الحجم مطلوب.').max(80),
  price: z.coerce.number().min(0, 'السعر يجب أن يكون صفراً أو أكبر.'),
  is_available: z.boolean().default(true),
  sort_order: z.coerce.number().int().min(0).max(999).default(0),
});

export const productAddonLinkSchema = z.object({
  addon_id: z.string().uuid(),
  is_required: z.boolean().default(false),
  max_select: z.coerce.number().int().min(1).max(20).default(1),
  sort_order: z.coerce.number().int().min(0).max(999).default(0),
});

export const productInputSchema = z.object({
  category_id: z.string().uuid('يرجى اختيار القسم.'),
  item_code: z.string().trim().max(40).optional().nullable(),
  name_ar: z.string().trim().min(2, 'اسم المنتج مطلوب.').max(140),
  name_en: z.string().trim().max(140).optional().nullable(),
  slug: z.string().trim().max(140).optional(),
  description: z.string().trim().max(1200).optional().nullable(),
  base_price: z.union([z.coerce.number().min(0), z.null()]).optional(),
  pricing_mode: z.enum(['fixed', 'by_gram', 'cashier_priced']).default('fixed'),
  currency: z.string().trim().min(2).max(10).default('YER'),
  image_urls: z.array(productImageSchema).max(10).default([]),
  availability_status: z.enum(['available', 'unavailable']).default('available'),
  publication_status: z.enum(['draft', 'published', 'unavailable', 'archived']).default('draft'),
  promo_badge: z.string().trim().max(40).optional().nullable(),
  min_quantity: z.coerce.number().int().min(1).max(100).default(1),
  max_quantity: z.coerce.number().int().min(1).max(500).default(50),
  is_featured: z.boolean().default(false),
  sort_order: z.coerce.number().int().min(0).max(9999).default(0),
  needs_review: z.boolean().optional(),
  review_reason: z.string().trim().max(500).optional().nullable(),
  variants: z.array(productVariantInputSchema).max(20).default([]),
  addons: z.array(productAddonLinkSchema).max(30).default([]),
});

export const addonInputSchema = z.object({
  name_ar: z.string().trim().min(2, 'اسم الإضافة مطلوب.').max(100),
  price: z.coerce.number().min(0, 'السعر يجب أن يكون صفراً أو أكبر.'),
  is_active: z.boolean().default(true),
});

export const offerInputSchema = z
  .object({
    title: z.string().trim().min(2, 'عنوان العرض مطلوب.').max(140),
    description: z.string().trim().max(600).optional().nullable(),
    image_url: z.string().trim().max(500).optional().nullable(),
    discount_type: z.enum(['special_price', 'percentage', 'fixed_amount']),
    discount_value: z.coerce.number().min(0, 'قيمة الخصم يجب أن تكون موجبة.'),
    starts_at: z.string().min(1, 'تاريخ البداية مطلوب.'),
    ends_at: z.string().min(1, 'تاريخ النهاية مطلوب.'),
    is_active: z.boolean().default(false),
    product_ids: z.array(z.string().uuid()).default([]),
    category_ids: z.array(z.string().uuid()).default([]),
  })
  .refine((d) => new Date(d.ends_at).getTime() > new Date(d.starts_at).getTime(), {
    message: 'يجب أن يكون تاريخ النهاية بعد تاريخ البداية.',
    path: ['ends_at'],
  })
  .refine((d) => d.discount_type !== 'percentage' || d.discount_value <= 100, {
    message: 'نسبة الخصم لا يمكن أن تتجاوز 100%.',
    path: ['discount_value'],
  });

export const deliveryZoneInputSchema = z.object({
  name: z.string().trim().min(2, 'اسم المنطقة مطلوب.').max(140),
  fee: z.coerce.number().min(0, 'رسوم التوصيل يجب أن تكون صفراً أو أكبر.'),
  minimum_order: z.coerce.number().min(0).default(0),
  estimated_minutes: z.coerce.number().int().min(5).max(300).default(45),
  is_active: z.boolean().default(true),
  sort_order: z.coerce.number().int().min(0).max(999).default(0),
});

export const whatsappContactInputSchema = z.object({
  label: z.string().trim().min(2, 'الاسم الظاهر للرقم مطلوب.').max(100),
  phone_e164: phoneE164Schema,
  is_active: z.boolean().default(true),
  is_default: z.boolean().default(false),
  sort_order: z.coerce.number().int().min(0).max(99).default(0),
});

export const cartItemPayloadSchema = z.object({
  product_id: z.string().uuid(),
  variant_id: z.string().uuid().optional().nullable(),
  quantity: z.coerce.number().int().min(1).max(200),
  weight_grams: z.coerce.number().int().min(50).max(50000).optional().nullable(),
  addons: z
    .array(
      z.object({
        addon_id: z.string().uuid(),
        quantity: z.coerce.number().int().min(1).max(20).default(1),
      })
    )
    .max(20)
    .default([]),
  notes: z.string().trim().max(300).optional().nullable(),
  client_unit_price: z.coerce.number().optional(),
});

export const cartValidateSchema = z.object({
  items: z.array(cartItemPayloadSchema).min(1, 'السلة فارغة.').max(50),
  fulfillment_method: z.enum(['delivery', 'pickup']).default('pickup'),
  delivery_zone_id: z.string().uuid().optional().nullable(),
});

export const createOrderSchema = z.object({
  idempotency_key: z.string().trim().min(8).max(120),
  customer_name: z.string().trim().min(2, 'يرجى إدخال الاسم.').max(120),
  customer_phone: customerPhoneSchema,
  fulfillment_method: z.enum(['delivery', 'pickup']),
  delivery_zone_id: z.string().uuid().optional().nullable(),
  address: z.string().trim().max(400).optional().nullable(),
  customer_notes: z.string().trim().max(600).optional().nullable(),
  payment_method_id: z.string().trim().min(1, 'يرجى اختيار وسيلة الدفع.').max(80),
  items: z.array(cartItemPayloadSchema).min(1, 'السلة فارغة.').max(50),
  accept_price_updates: z.boolean().optional(),
});

export const orderStatusUpdateSchema = z.object({
  status: z.enum(ORDER_STATUSES),
  note: z.string().trim().max(500).optional().nullable(),
});

export const orderInternalNotesSchema = z.object({
  internal_notes: z.string().trim().max(2000),
});

export const convertOrderToInvoiceSchema = z.object({
  payment_method: z.string().trim().min(2, 'يرجى تحديد وسيلة التحصيل.').max(100),
  collected_amount: z.coerce.number().min(0).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const adminUserCreateSchema = z.object({
  full_name: z.string().trim().min(2, 'الاسم الكامل مطلوب.').max(120),
  email: z.string().trim().email('البريد الإلكتروني غير صالح.').max(150),
  password: z.string().min(8).max(128),
  role: z.enum(['OWNER', 'ADMIN', 'CASHIER', 'ORDER_MANAGER', 'CATALOG_EDITOR']),
  is_active: z.boolean().default(true),
});

export const adminUserUpdateSchema = z.object({
  full_name: z.string().trim().min(2).max(120).optional(),
  role: z.enum(['OWNER', 'ADMIN', 'CASHIER', 'ORDER_MANAGER', 'CATALOG_EDITOR']).optional(),
  is_active: z.boolean().optional(),
  new_password: z.string().min(8).max(128).optional(),
});
