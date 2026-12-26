-- ============================================================================
-- منصة عصائر الأمير – Alamer Juices
-- Initial Seed Data (Idempotent)
-- ============================================================================
-- IMPORTANT (REQUIREMENTS.md Section 7 & 16):
-- 1. All initial products from public posts are inserted STRICTLY as DRAFTS
--    (publication_status = 'draft', base_price = NULL). No unverified prices
--    or expired Instagram offers are published automatically.
-- 2. No default admin user or password is hardcoded here; create the OWNER
--    securely via `npm run db:create-owner`.
-- 3. Both official WhatsApp numbers (+967776655876 default, +967777467577)
--    are seeded as active and editable from the admin panel.

-- 1. WhatsApp Contacts
INSERT INTO whatsapp_contacts (label, phone_e164, is_active, is_default, sort_order)
VALUES
  ('واتساب 1 – الطلبات الرئيسي', '+967776655876', TRUE, TRUE, 1),
  ('واتساب 2 – الطلبات المساند', '+967777467577', TRUE, FALSE, 2)
ON CONFLICT (phone_e164) DO NOTHING;

-- 2. Default Store Settings (all editable from /admin/settings)
INSERT INTO store_settings (key, value, is_public) VALUES
  ('store_identity', '{
    "name_ar": "عصائر الأمير",
    "name_en": "Alamer Juices",
    "tagline": "عصائر طبيعية، كوكتيلات طازجة، خلطات مميزة، سندويشات ووجبات خفيفة.",
    "logo_url": "",
    "favicon_url": "",
    "instagram_handle": "@alamer4juice",
    "instagram_url": "https://www.instagram.com/alamer4juice/",
    "hero_announcement": "أهلاً بكم في منصة عصائر الأمير — اطلبوا عصائركم الطازجة بسهولة وأرسلوا الطلب عبر واتساب",
    "hero_cta_menu": "تصفح القائمة",
    "hero_cta_whatsapp": "اطلب عبر واتساب",
    "primary_color": "#FFFFFF",
    "accent_color": "#F27A1A",
    "text_color": "#163A5F"
  }'::jsonb, TRUE),
  ('currency_config', '{
    "code": "YER",
    "symbol": "ر.ي",
    "decimals": 0
  }'::jsonb, TRUE),
  ('location_and_contact', '{
    "address": "صنعاء – الأصبحي – شارع المقالح – بالقرب من الشلال مول",
    "map_url": "",
    "phone_display": "+967776655876 / +967777467577",
    "email": "",
    "timezone": "Asia/Aden"
  }'::jsonb, TRUE),
  ('working_hours', '{
    "mode": "schedule",
    "display_note": "يرجى مراجعة ساعات العمل المعتمدة من لوحة الإدارة (مبدئياً 24 ساعة وفق المنشورات العامة)",
    "is_24_hours": true,
    "force_closed": false,
    "schedule": {
      "saturday":  {"open": "00:00", "close": "23:59", "closed": false},
      "sunday":    {"open": "00:00", "close": "23:59", "closed": false},
      "monday":    {"open": "00:00", "close": "23:59", "closed": false},
      "tuesday":   {"open": "00:00", "close": "23:59", "closed": false},
      "wednesday": {"open": "00:00", "close": "23:59", "closed": false},
      "thursday":  {"open": "00:00", "close": "23:59", "closed": false},
      "friday":    {"open": "00:00", "close": "23:59", "closed": false}
    }
  }'::jsonb, TRUE),
  ('order_and_delivery', '{
    "minimum_order": 0,
    "pickup_enabled": true,
    "delivery_enabled": true,
    "free_delivery_enabled": false,
    "free_delivery_threshold": 0,
    "delivery_instructions": "يتم التوصيل داخل المناطق المفعّلة في صنعاء وفق رسوم المنطقة الظاهرة قبل تأكيد الطلب.",
    "pickup_instructions": "يمكنك الاستلام مباشرة من فرع الأصبحي – شارع المقالح – بالقرب من الشلال مول بدون رسوم توصيل."
  }'::jsonb, TRUE),
  ('payment_methods', '[
    {"id": "cash_on_delivery", "label": "الدفع نقداً عند الاستلام", "instructions": "ادفع المبلغ نقداً للمندوب أو عند الاستلام من المحل.", "is_active": true},
    {"id": "direct_at_store", "label": "الدفع المباشر في المحل", "instructions": "عند اختيار الاستلام من المحل.", "is_active": true}
  ]'::jsonb, TRUE),
  ('content_pages', '{
    "about_title": "قصة عصائر الأمير",
    "about_body": "نقدّم في عصائر الأمير – Alamer Juices تشكيلة متجددة من العصائر الطبيعية، الكوكتيلات الطازجة، الخلطات المميزة، السندويشات والوجبات الخفيفة في صنعاء – الأصبحي – شارع المقالح بالقرب من الشلال مول. نحرص على الجودة والطعم الطازج وتسهيل تجربة الطلب عبر منصتنا الرسمية.\n\n(يمكن لصاحب النشاط تحرير هذا النص بالكامل من لوحة الإدارة).",
    "delivery_policy": "تُحتسب رسوم التوصيل حسب المنطقة المختارة وتظهر بوضوح قبل تأكيد الطلب. الاستلام من المحل مجاني بالكامل. قد تختلف مدة التوصيل حسب ضغط الطلبات وحالة الطرق.",
    "cancellation_policy": "يمكن طلب تعديل أو إلغاء الطلب عبر التواصل المباشر على أحد رقمي واتساب قبل بدء التجهيز. لا يُعدّ الطلب مؤكداً إلا بعد تأكيده من فريق المحل عبر واتساب.",
    "replacement_policy": "في حال وجود أي ملاحظة على الطلب المستلم، يرجى التواصل معنا فور الاستلام عبر واتساب مع ذكر رقم الطلب لمعالجة الأمر.",
    "privacy_policy": "نجمع فقط البيانات اللازمة لتجهيز وتوصيل طلبك والتواصل معك بشأنه (الاسم، رقم الهاتف، العنوان عند التوصيل). لا نشارك بياناتك مع أطراف غير مخولة ولا نعرضها على الصفحات العامة، ولا نخزن أي بيانات بطاقات دفع إلكترونية.",
    "checkout_privacy_notice": "تُستخدم بياناتك (الاسم، الهاتف، والعنوان) فقط لغرض تجهيز الطلب والتواصل معك حوله."
  }'::jsonb, TRUE)
ON CONFLICT (key) DO NOTHING;

-- 3. Default Categories (Section 7: 6 editable foundational categories)
INSERT INTO categories (name_ar, name_en, slug, description, sort_order, is_published, is_archived)
VALUES
  ('العصائر الطبيعية', 'Fresh Juices', 'fresh-juices', 'عصائر فواكه طبيعية طازجة محضّرة بعناية.', 1, TRUE, FALSE),
  ('الكوكتيلات والخلطات', 'Cocktails & Blends', 'cocktails-blends', 'كوكتيلات غنية وخلطات عصائر الأمير الخاصة.', 2, TRUE, FALSE),
  ('العصائر المعبأة والزجاجات', 'Bottled Juices', 'bottled-juices', 'عصائر طازجة معبأة في زجاجات محكمة جاهزة للاستمتاع.', 3, TRUE, FALSE),
  ('البوكسات والعروض', 'Boxes & Deals', 'boxes-deals', 'بوكسات موسمية ومجموعات مختارة للمشاركة والمناسبات.', 4, TRUE, FALSE),
  ('السندويشات', 'Sandwiches', 'sandwiches', 'تشكيلة سندويشات طازجة محضّرة يومياً.', 5, TRUE, FALSE),
  ('الوجبات الخفيفة', 'Light Meals & Snacks', 'light-meals', 'وجبات خفيفة ومقبلات سريعة ترافق عصيرك.', 6, TRUE, FALSE)
ON CONFLICT (slug) DO NOTHING;

-- 4. Initial Delivery Zones (Editable from /admin/delivery - sample Sana'a areas near Al-Asbahi)
INSERT INTO delivery_zones (name, fee, minimum_order, estimated_minutes, is_active, sort_order)
VALUES
  ('الأصبحي – شارع المقالح ومحيط الشلال مول', 500, 0, 25, TRUE, 1),
  ('حدة وشارع الخمسين', 1000, 0, 35, TRUE, 2),
  ('بيت بوس والسنينة', 1200, 0, 45, TRUE, 3)
ON CONFLICT (name) DO NOTHING;

-- 5. Draft Products from Public Brand Mentions (Section 7)
-- STRICTLY DRAFT (publication_status = 'draft', base_price = NULL).
-- NEVER auto-published; admin reviews & sets verified price/photos before publishing.
INSERT INTO products (
  category_id, name_ar, name_en, slug, description, base_price,
  currency, image_urls, availability_status, publication_status, is_featured, sort_order
)
SELECT
  c.id, v.name_ar, v.name_en, v.slug, v.description, NULL,
  'YER', '[]'::jsonb, 'available', 'draft', FALSE, v.sort_order
FROM (
  VALUES
    ('fresh-juices',     'خوخ مع برتقال',      'Peach & Orange',     'peach-with-orange',     'مسودة أولية — يرجى مراجعة الوصف والسعر والصورة الأصلية قبل النشر.', 1),
    ('bottled-juices',   'زجاج الخوخ',         'Peach Bottle',       'peach-bottle',          'مسودة أولية — عصير خوخ معبأ في زجاج. يرجى اعتماد السعر والصورة قبل النشر.', 2),
    ('bottled-juices',   'زجاج العنب',         'Grape Bottle',       'grape-bottle',          'مسودة أولية — عصير عنب معبأ في زجاج. يرجى اعتماد السعر والصورة قبل النشر.', 3),
    ('bottled-juices',   'زجاج البُخارة',       'Plum Bottle',        'bukhara-plum-bottle',   'مسودة أولية — عصير البُخارة معبأ في زجاج. يرجى اعتماد السعر والصورة قبل النشر.', 4),
    ('cocktails-blends', 'عصير ليلة خميس',     'Laylat Khamis Juice','laylat-khamis-juice',   'مسودة أولية — خلطة مميزة من عصائر الأمير. يرجى اعتماد الوصف والسعر قبل النشر.', 5),
    ('boxes-deals',      'بوكس الموسم',        'Season Box',         'season-box',            'مسودة أولية — تشكيلة نكهات موسمية (العنب، الرمان، الجوافة، الفرَسك، البرتقال، ولمسات). يرجى اعتماد المحتويات والسعر قبل النشر.', 6),
    ('fresh-juices',     'عصير الرمان الطبيعي', 'Fresh Pomegranate',  'fresh-pomegranate',     'مسودة أولية — من النكهات المذكورة في المنشورات العامة. يرجى اعتماد السعر قبل النشر.', 7),
    ('fresh-juices',     'عصير الجوافة الطبيعي','Fresh Guava',        'fresh-guava',           'مسودة أولية — من النكهات المذكورة في المنشورات العامة. يرجى اعتماد السعر قبل النشر.', 8),
    ('fresh-juices',     'عصير الفرَسك',        'Fresh Peach Local',  'fresh-fursuk',          'مسودة أولية — من النكهات المذكورة في المنشورات العامة. يرجى اعتماد السعر قبل النشر.', 9),
    ('fresh-juices',     'عصير البرتقال الطبيعي','Fresh Orange',      'fresh-orange',          'مسودة أولية — من النكهات المذكورة في المنشورات العامة. يرجى اعتماد السعر قبل النشر.', 10),
    ('sandwiches',       'سندويش مميز (مسودة)','Signature Sandwich', 'signature-sandwich',    'مسودة أولية لقسم السندويشات — يرجى تحديد الأصناف والأسعار المعتمدة.', 11),
    ('light-meals',      'وجبة خفيفة (مسودة)', 'Light Snack',        'light-snack-draft',     'مسودة أولية لقسم الوجبات الخفيفة — يرجى تحديد الأصناف والأسعار المعتمدة.', 12)
) AS v(cat_slug, name_ar, name_en, slug, description, sort_order)
JOIN categories c ON c.slug = v.cat_slug
ON CONFLICT (slug) DO NOTHING;
