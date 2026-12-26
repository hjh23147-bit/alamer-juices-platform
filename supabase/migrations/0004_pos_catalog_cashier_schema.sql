-- ============================================================================
-- منصة عصائر الأمير – Alamer Juices
-- Migration 0004: POS Catalog Import, Persistent Carts, Cashier & Invoices
-- ============================================================================

-- 1. Roles lookup table (OWNER, ADMIN, CASHIER, ORDER_MANAGER, CATALOG_EDITOR)
CREATE TABLE IF NOT EXISTS roles (
  code TEXT PRIMARY KEY,
  name_ar TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO roles (code, name_ar, description) VALUES
  ('OWNER', 'المالك', 'كامل صلاحيات النظام وإدارة المستخدمين والإعدادات والتقارير'),
  ('ADMIN', 'مدير المتجر', 'إدارة الكتالوج والأسعار والعروض والتوصيل والطلبات وأرقام واتساب'),
  ('CASHIER', 'الكاشير', 'استقبال الطلبات ومراجعتها وتحديث الحالات وتأكيد التحصيل وإصدار فواتير البيع'),
  ('ORDER_MANAGER', 'مسؤول الطلبات', 'متابعة الطلبات وتحديث حالاتها وإضافة الملاحظات التشغيلية'),
  ('CATALOG_EDITOR', 'محرر الكتالوج', 'إدارة الأقسام والمنتجات والصور دون تعديل المستخدمين أو إعدادات الدفع')
ON CONFLICT (code) DO NOTHING;

-- Expand admin_users role constraint to include CASHIER
ALTER TABLE admin_users DROP CONSTRAINT IF EXISTS admin_users_role_check;
ALTER TABLE admin_users
  ADD CONSTRAINT admin_users_role_check
  CHECK (role IN ('OWNER', 'ADMIN', 'CASHIER', 'ORDER_MANAGER', 'CATALOG_EDITOR'));

-- Non-secret Users view over admin_users (single source of truth)
CREATE OR REPLACE VIEW users AS
SELECT id, full_name, username, email, role, is_active, created_at, updated_at
FROM admin_users;

-- 2. Product Import Batches (Audit trail for POS catalog imports)
CREATE TABLE IF NOT EXISTS product_import_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_name TEXT NOT NULL,
  source_directory TEXT NOT NULL DEFAULT 'assets/catalog_source',
  total_categories INTEGER NOT NULL DEFAULT 0,
  total_items INTEGER NOT NULL DEFAULT 0,
  published_items INTEGER NOT NULL DEFAULT 0,
  review_items INTEGER NOT NULL DEFAULT 0,
  imported_by UUID REFERENCES admin_users(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Enhance categories & products for POS SKU codes and review workflow
ALTER TABLE categories
  ADD COLUMN IF NOT EXISTS source_image TEXT;

ALTER TABLE products
  ADD COLUMN IF NOT EXISTS item_code TEXT,
  ADD COLUMN IF NOT EXISTS source_image TEXT,
  ADD COLUMN IF NOT EXISTS import_batch_id UUID REFERENCES product_import_batches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS needs_review BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS review_reason TEXT,
  ADD COLUMN IF NOT EXISTS raw_price_text TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_products_item_code_unique
  ON products(item_code) WHERE item_code IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_products_needs_review
  ON products(needs_review) WHERE needs_review = TRUE;

-- 4. Product Images normalized table
CREATE TABLE IF NOT EXISTS product_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  thumb_url TEXT,
  alt_text TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_product_images_product_id
  ON product_images(product_id, sort_order);

-- 5. Persistent Carts & Cart Items
CREATE TABLE IF NOT EXISTS carts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_token TEXT NOT NULL UNIQUE,
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_carts_updated_at
  BEFORE UPDATE ON carts
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id UUID NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  variant_id UUID REFERENCES product_variants(id) ON DELETE SET NULL,
  quantity INTEGER NOT NULL CHECK (quantity >= 1),
  addons_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cart_items_cart_id ON cart_items(cart_id);

CREATE TRIGGER trg_cart_items_updated_at
  BEFORE UPDATE ON cart_items
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 6. Cashier Order Statuses, Invoice Conversion & Payments
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE orders
  ADD CONSTRAINT orders_status_check
  CHECK (
    status IN (
      'awaiting_whatsapp',
      'new',
      'in_review',
      'confirmed',
      'preparing',
      'ready',
      'out_for_delivery',
      'delivered',
      'paid',
      'completed',
      'cancelled'
    )
  );

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS invoice_number TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS invoiced_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS invoiced_by UUID REFERENCES admin_users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'unpaid'
    CHECK (payment_status IN ('unpaid', 'paid', 'refunded'));

ALTER TABLE order_items
  ADD COLUMN IF NOT EXISTS item_code_snapshot TEXT;

CREATE TABLE IF NOT EXISTS invoice_daily_sequences (
  invoice_date DATE PRIMARY KEY,
  last_seq INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  invoice_number TEXT NOT NULL UNIQUE,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  currency TEXT NOT NULL DEFAULT 'YER',
  payment_method TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'collected' CHECK (status IN ('collected', 'refunded', 'void')),
  collected_by UUID REFERENCES admin_users(id) ON DELETE SET NULL,
  collected_by_name TEXT,
  collected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payments_order_id ON payments(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_collected_at ON payments(collected_at DESC);

-- 7. Promotions view over offers (single source of truth)
CREATE OR REPLACE VIEW promotions AS
SELECT id, title, description, image_url, discount_type, discount_value, starts_at, ends_at, is_active, created_at, updated_at
FROM offers;

-- 8. Row Level Security for new tables
ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_import_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_daily_sequences ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    DROP POLICY IF EXISTS public_read_product_images ON product_images;
    CREATE POLICY public_read_product_images ON product_images
      FOR SELECT TO anon
      USING (
        EXISTS (
          SELECT 1 FROM products p
          WHERE p.id = product_images.product_id
            AND p.publication_status = 'published'
        )
      );
  END IF;
END
$$;
