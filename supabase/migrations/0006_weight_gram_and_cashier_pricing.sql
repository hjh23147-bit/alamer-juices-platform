-- ============================================================================
-- منصة عصائر الأمير – Alamer Juices
-- Migration 0006: By-Gram Weight Items & Cashier-Settled Pricing Support
-- ============================================================================

ALTER TABLE products
  ADD COLUMN IF NOT EXISTS pricing_mode TEXT NOT NULL DEFAULT 'fixed'
    CHECK (pricing_mode IN ('fixed', 'by_gram', 'cashier_priced'));

ALTER TABLE cart_items
  ADD COLUMN IF NOT EXISTS weight_grams INTEGER
    CHECK (weight_grams IS NULL OR weight_grams >= 1);

ALTER TABLE order_items
  ADD COLUMN IF NOT EXISTS pricing_mode_snapshot TEXT NOT NULL DEFAULT 'fixed'
    CHECK (pricing_mode_snapshot IN ('fixed', 'by_gram', 'cashier_priced')),
  ADD COLUMN IF NOT EXISTS weight_grams INTEGER
    CHECK (weight_grams IS NULL OR weight_grams >= 1);
