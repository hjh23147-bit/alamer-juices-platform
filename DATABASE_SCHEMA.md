# مخطط قاعدة البيانات — منصة متجر عصائر الأمير (`DATABASE_SCHEMA.md`)

تستخدم منصة **عصائر الأمير** قاعدة بيانات **PostgreSQL 16** (متوافقة بالكامل مع التشغيل المحلي و **Supabase PostgreSQL**) مع ترحيلات مرقمة ومتدرجة في مجلد `supabase/migrations/` وسياسات **Row Level Security (RLS)** لحماية بيانات العملاء والطلبات والمدفوعات.

---

## ملفات الترحيل المطبّقة

| الترتيب | الملف | الغرض |
| --- | --- | --- |
| 1 | `supabase/migrations/0001_initial_schema.sql` | الجداول الأساسية للكتالوج والطلبات والعملاء ومناطق التوصيل وأرقام واتساب وإعدادات المتجر وسجل التدقيق |
| 2 | `supabase/migrations/0002_rls_and_security.sql` | تفعيل سياسات Row Level Security (RLS) وصلاحيات الدور العام `anon` لحماية بيانات العملاء والطلبات |
| 3 | `supabase/migrations/0003_admin_username.sql` | دعم تسجيل الدخول باسم المستخدم (`username`) بجانب البريد الإلكتروني لحسابات الإدارة |
| 4 | `supabase/migrations/0004_pos_catalog_cashier_schema.sql` | جداول `roles`, `product_import_batches`, `product_images`, `carts`, `cart_items`, `payments`, `invoice_daily_sequences` وعروض `users` و `promotions` ودعم `item_code` و `needs_review` ودور `CASHIER` |

---

## الجداول والعلاقات الأساسية

### 1. الكتالوج والأصناف والاستيراد

#### `categories` — الأقسام العشرة الرئيسية
| العمود | النوع | القيود / الملاحظات |
| --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY` |
| `name_ar` | `TEXT` | `NOT NULL` — اسم القسم بالعربية |
| `name_en` | `TEXT` | اختياري |
| `slug` | `TEXT` | `UNIQUE NOT NULL` |
| `description` | `TEXT` | وصف القسم |
| `image_url` | `TEXT` | صورة القسم إن توفرت |
| `source_image` | `TEXT` | اسم صورة الكاشير المصدرية (مثال: `IMG_20261224_201832.jpg`) |
| `sort_order` | `INTEGER` | ترتيب العرض |
| `is_published` | `BOOLEAN` | إظهار/إخفاء القسم في المتجر |
| `is_archived` | `BOOLEAN` | أرشفة القسم بدلاً من الحذف عند وجود ارتباطات |

#### `product_import_batches` — دفعات استيراد الكتالوج
| العمود | النوع | الملاحظات |
| --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY` |
| `source_name` | `TEXT` | اسم دفعة الاستيراد |
| `source_directory` | `TEXT` | افتراضياً `assets/catalog_source` |
| `total_categories` | `INTEGER` | عدد الأقسام المستوردة |
| `total_items` | `INTEGER` | إجمالي الأصناف (763) |
| `published_items` | `INTEGER` | الأصناف الجاهزة والمنشورة (705) |
| `review_items` | `INTEGER` | الأصناف المحجوزة للمراجعة (58) |
| `imported_by` | `UUID` | مرجع إلى `admin_users(id)` |
| `created_at` | `TIMESTAMPTZ` | تاريخ ووقت الدفعة |

#### `products` — المنتجات والأصناف (763 صنفاً من صور نقطة البيع)
| العمود | النوع | القيود / الملاحظات |
| --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY` |
| `category_id` | `UUID` | `REFERENCES categories(id) ON DELETE RESTRICT` |
| `item_code` | `TEXT` | فهرس فريد جزئي (`WHERE item_code IS NOT NULL`) — يحتفظ برقم الصنف الأصلي دون حذف |
| `name_ar` | `TEXT` | `NOT NULL` — اسم الصنف العربي |
| `name_en` | `TEXT` | اختياري |
| `slug` | `TEXT` | `UNIQUE NOT NULL` |
| `description` | `TEXT` | وصف الصنف |
| `base_price` | `NUMERIC(12,2)` | السعر الأساسي (يُسمح بـ `NULL` للمسودات غير المكتملة فقط) |
| `currency` | `TEXT` | `YER` |
| `image_urls` | `JSONB` | مصفوفة الصور المرتبطة (متزامنة مع `product_images`) |
| `availability_status` | `TEXT` | `available` \| `unavailable` |
| `publication_status` | `TEXT` | `draft` \| `published` \| `unavailable` \| `archived` |
| `needs_review` | `BOOLEAN` | `TRUE` للأصناف غير الواضحة أو المشكوك بسعرها (يُمنع نشرها برمجياً) |
| `review_reason` | `TEXT` | سبب إدراج الصنف في قائمة المراجعة |
| `raw_price_text` | `TEXT` | النص الخام للسعر كما ظهر في الصورة |
| `source_image` | `TEXT` | اسم ملف الصورة المصدرية |
| `import_batch_id` | `UUID` | `REFERENCES product_import_batches(id)` |
| `promo_badge` | `TEXT` | شارة ترويجية اختيارية |
| `min_quantity` / `max_quantity` | `INTEGER` | حدود الكمية المسموحة |
| `is_featured` | `BOOLEAN` | إظهار في المنتجات المميزة / الأكثر طلباً |
| `sort_order` | `INTEGER` | ترتيب العرض داخل القسم |

#### `product_images` — صور المنتجات
- `id (UUID PK)`, `product_id (FK -> products ON DELETE CASCADE)`, `image_url`, `thumb_url`, `alt_text`, `sort_order`, `is_primary`, `created_at`.

#### `product_variants` و `addons` و `product_addons`
- `product_variants`: أحجام/خيارات المنتج (`id`, `product_id`, `name`, `price`, `is_available`, `sort_order`).
- `addons`: الإضافات الاختيارية (`id`, `name_ar`, `price`, `is_active`).
- `product_addons`: جدول ربط متعدد لمتعدد بين المنتجات والإضافات (`product_id`, `addon_id`, `is_required`, `max_select`, `sort_order`).

---

### 2. السلة الدائمة والعملاء

#### `customers`
- `id (UUID PK)`, `name`, `phone (UNIQUE)`, `default_address`, `created_at`, `updated_at`.

#### `carts` و `cart_items`
- `carts`: `id (UUID PK)`, `cart_token (UNIQUE)` (يُربط عبر كوكي `HttpOnly` باسم `alamer_cart_token`), `customer_id (FK -> customers)`, `created_at`, `updated_at`.
- `cart_items`: `id (UUID PK)`, `cart_id (FK -> carts ON DELETE CASCADE)`, `product_id (FK -> products ON DELETE CASCADE)`, `variant_id (FK -> product_variants ON DELETE SET NULL)`, `quantity (CHECK >= 1)`, `addons_json (JSONB)`, `notes`, `created_at`, `updated_at`.

---

### 3. الطلبات والفواتير والمدفوعات

#### `orders` — الطلبات
| العمود | النوع | الملاحظات |
| --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY` |
| `public_id` | `TEXT UNIQUE` | معرّف عشوائي آمن للرابط العام `/order/[publicId]` |
| `public_order_number` | `TEXT UNIQUE` | رقم الطلب المتسلسل اليومي `AJ-YYYYMMDD-0001` (توقيت `Asia/Aden`) |
| `idempotency_key` | `TEXT UNIQUE` | يمنع تكرار الطلب عند إعادة الإرسال أو النقر المزدوج |
| `invoice_number` | `TEXT UNIQUE` | رقم فاتورة البيع المعتمدة `INV-YYYYMMDD-0001` عند تأكيد الكاشير للتحصيل |
| `invoiced_at` | `TIMESTAMPTZ` | وقت إصدار الفاتورة وتأكيد التحصيل |
| `invoiced_by` | `UUID` | الكاشير/المدير الذي أصدر الفاتورة |
| `payment_status` | `TEXT` | `unpaid` \| `paid` \| `refunded` (لا يصبح `paid` إلا بعد تأكيد التحصيل) |
| `customer_id` | `UUID` | `REFERENCES customers(id)` |
| `customer_name_snapshot` / `customer_phone_snapshot` | `TEXT` | نسخة ثابتة من بيانات العميل وقت الطلب |
| `fulfillment_method` | `TEXT` | `delivery` \| `pickup` |
| `delivery_zone_id` / `delivery_zone_name_snapshot` / `address_snapshot` | `UUID / TEXT` | بيانات التوصيل المحفوظة |
| `subtotal` / `discount_total` / `delivery_fee` / `grand_total` | `NUMERIC(12,2)` | قيم محسوبة مركزياً على الخادم فقط |
| `status` | `TEXT` | `awaiting_whatsapp`, `new`, `in_review`, `confirmed`, `preparing`, `ready`, `out_for_delivery`, `delivered`, `paid`, `completed`, `cancelled` |
| `selected_whatsapp_contact_id` / `whatsapp_opened_at` | `UUID / TIMESTAMPTZ` | رقم واتساب المختار عند الإرسال |
| `customer_notes` / `internal_notes` | `TEXT` | ملاحظات العميل + ملاحظات داخلية للكاشير والإدارة |

#### `order_items` و `order_item_addons` — نسخ ثابتة لأسعار الأصناف وقت الطلب
> **حماية الفواتير التاريخية:** يتم حفظ `item_code_snapshot` و `product_name_snapshot` و `variant_name_snapshot` و `unit_price_snapshot` و `discount_amount_snapshot` و `line_total` داخل `order_items` وقت إنشاء الطلب، فلا تتغير أي فاتورة أو طلب قديم عند تعديل أسعار المنتجات لاحقاً من لوحة الإدارة.

#### `payments` — سجل التحصيل المالي المعتمد
| العمود | النوع | الملاحظات |
| --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY` |
| `order_id` | `UUID` | `REFERENCES orders(id) ON DELETE RESTRICT` |
| `invoice_number` | `TEXT UNIQUE` | رقم الفاتورة المرتبطة (`INV-YYYYMMDD-XXXX`) |
| `amount` | `NUMERIC(12,2)` | المبلغ المحصّل |
| `currency` | `TEXT` | `YER` |
| `payment_method` | `TEXT` | وسيلة التحصيل الفعلية (نقداً، عند الاستلام، تحويل، محفظة) |
| `status` | `TEXT` | `collected` \| `refunded` \| `void` |
| `collected_by` / `collected_by_name` | `UUID / TEXT` | الكاشير المستلم |
| `collected_at` | `TIMESTAMPTZ` | وقت التحصيل الفعلي |
| `notes` | `TEXT` | ملاحظات التحصيل / المرجع |

#### الجداول المساندة للطلبات والتسلسلات
- `order_daily_sequences`: عداد ذري يومي لأرقام الطلبات `AJ-YYYYMMDD-XXXX`.
- `invoice_daily_sequences`: عداد ذري يومي لأرقام الفواتير `INV-YYYYMMDD-XXXX`.
- `order_status_history`: سجل زمني كامل لكل تغيير في حالة الطلب ومن قام به.

---

### 4. العروض والإعدادات والصلاحيات والتدقيق

- **`offers` + `offer_products` + `offer_categories` + عرض `promotions`**: العروض المجدولة (`percentage`, `fixed_amount`, `fixed_price`) التي تسري فقط بين `starts_at` و `ends_at`.
- **`delivery_zones`**: مناطق التوصيل ورسومها والحد الأدنى والوقت التقديري.
- **`whatsapp_contacts`**: أرقام واتساب المتجر القابلة للتعديل والتفعيل/التعطيل من الإدارة.
- **`store_settings`**: إعدادات المتجر المركزية (`store_identity`, `location_and_contact`, `working_hours`, `currency_config`, `order_and_delivery`, `payment_methods`, `theme_config`, `content_pages`).
- **`roles`**: جدول الأدوار المعتمدة (`OWNER`, `ADMIN`, `CASHIER`, `ORDER_MANAGER`, `CATALOG_EDITOR`).
- **`admin_users` + عرض `users` + `admin_sessions`**: حسابات الإدارة والكاشير (تجزئة `scrypt` مع `salt` عشوائي فريد) وجلسات مؤمّنة قابلة للإبطال الفوري.
- **`media_assets`**: سجل الصور المرفوعة خارج الجذر العام مع التحقق من البصمة الثنائية (Magic Bytes).
- **`audit_logs`**: سجل تدقيق غير قابل للتلاعب لجميع عمليات التعديل والحذف وإصدار الفواتير.

---

## مخطط العلاقات (ERD)

```mermaid
erDiagram
    categories ||--o{ products : "contains"
    product_import_batches ||--o{ products : "tracks"
    products ||--o{ product_images : "has"
    products ||--o{ product_variants : "has"
    products ||--o{ product_addons : "allows"
    addons ||--o{ product_addons : "linked"
    customers ||--o{ carts : "owns"
    carts ||--o{ cart_items : "contains"
    customers ||--o{ orders : "places"
    delivery_zones ||--o{ orders : "serves"
    whatsapp_contacts ||--o{ orders : "receives"
    orders ||--o{ order_items : "snapshots"
    order_items ||--o{ order_item_addons : "snapshots"
    orders ||--o{ order_status_history : "logs"
    orders ||--o{ payments : "settled_by"
    roles ||--o{ admin_users : "assigns"
    admin_users ||--o{ admin_sessions : "authenticates"
    admin_users ||--o{ payments : "collects"
```
