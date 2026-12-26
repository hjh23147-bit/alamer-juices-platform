-- ============================================================================
-- منصة عصائر الأمير – Alamer Juices
-- Migration 0003: Support optional unique username alongside email for admin login
-- ============================================================================

ALTER TABLE admin_users
  ADD COLUMN IF NOT EXISTS username TEXT UNIQUE;

CREATE INDEX IF NOT EXISTS idx_admin_users_username_lower
  ON admin_users (LOWER(username))
  WHERE username IS NOT NULL;
