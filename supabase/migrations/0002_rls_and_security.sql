-- ============================================================================
-- منصة عصائر الأمير – Alamer Juices
-- Migration 0002: Row Level Security (RLS) & Public Data Protection
-- ============================================================================
-- Prevents direct public/anon PostgREST access (when hosted on Supabase) from
-- reading customer PII, orders, admin users, sessions, or audit logs.
-- Backend server routes access the database via the dedicated server DB role.

ALTER TABLE admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE addons ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_addons ENABLE ROW LEVEL SECURITY;
ALTER TABLE offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE offer_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE offer_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE delivery_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_daily_sequences ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_item_addons ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Ensure anon role exists before creating Supabase-specific policies (no-op on vanilla PG)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    -- Public read-only policies ONLY for published catalog & public settings
    DROP POLICY IF EXISTS public_read_categories ON categories;
    CREATE POLICY public_read_categories ON categories
      FOR SELECT TO anon
      USING (is_published = TRUE AND is_archived = FALSE);

    DROP POLICY IF EXISTS public_read_products ON products;
    CREATE POLICY public_read_products ON products
      FOR SELECT TO anon
      USING (publication_status = 'published');

    DROP POLICY IF EXISTS public_read_variants ON product_variants;
    CREATE POLICY public_read_variants ON product_variants
      FOR SELECT TO anon
      USING (
        EXISTS (
          SELECT 1 FROM products p
          WHERE p.id = product_variants.product_id
            AND p.publication_status = 'published'
        )
      );

    DROP POLICY IF EXISTS public_read_addons ON addons;
    CREATE POLICY public_read_addons ON addons
      FOR SELECT TO anon
      USING (is_active = TRUE);

    DROP POLICY IF EXISTS public_read_product_addons ON product_addons;
    CREATE POLICY public_read_product_addons ON product_addons
      FOR SELECT TO anon
      USING (
        EXISTS (
          SELECT 1 FROM products p
          WHERE p.id = product_addons.product_id
            AND p.publication_status = 'published'
        )
      );

    DROP POLICY IF EXISTS public_read_offers ON offers;
    CREATE POLICY public_read_offers ON offers
      FOR SELECT TO anon
      USING (is_active = TRUE AND NOW() >= starts_at AND NOW() <= ends_at);

    DROP POLICY IF EXISTS public_read_offer_products ON offer_products;
    CREATE POLICY public_read_offer_products ON offer_products
      FOR SELECT TO anon
      USING (
        EXISTS (
          SELECT 1 FROM offers o
          WHERE o.id = offer_products.offer_id
            AND o.is_active = TRUE
            AND NOW() >= o.starts_at
            AND NOW() <= o.ends_at
        )
      );

    DROP POLICY IF EXISTS public_read_offer_categories ON offer_categories;
    CREATE POLICY public_read_offer_categories ON offer_categories
      FOR SELECT TO anon
      USING (
        EXISTS (
          SELECT 1 FROM offers o
          WHERE o.id = offer_categories.offer_id
            AND o.is_active = TRUE
            AND NOW() >= o.starts_at
            AND NOW() <= o.ends_at
        )
      );

    DROP POLICY IF EXISTS public_read_delivery_zones ON delivery_zones;
    CREATE POLICY public_read_delivery_zones ON delivery_zones
      FOR SELECT TO anon
      USING (is_active = TRUE);

    DROP POLICY IF EXISTS public_read_whatsapp_contacts ON whatsapp_contacts;
    CREATE POLICY public_read_whatsapp_contacts ON whatsapp_contacts
      FOR SELECT TO anon
      USING (is_active = TRUE);

    DROP POLICY IF EXISTS public_read_store_settings ON store_settings;
    CREATE POLICY public_read_store_settings ON store_settings
      FOR SELECT TO anon
      USING (is_public = TRUE);

    -- Explicitly NO anon policies on admin_users, admin_sessions, customers,
    -- orders, order_items, order_item_addons, order_status_history, audit_logs.
  END IF;
END
$$;
