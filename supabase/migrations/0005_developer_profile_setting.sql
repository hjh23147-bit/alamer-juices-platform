-- ============================================================================
-- منصة عصائر الأمير – Alamer Juices
-- Migration 0005: Developer Profile Setting (Configurable from Admin Settings)
-- ============================================================================

INSERT INTO store_settings (key, value, is_public)
VALUES (
  'developer_profile',
  '{
    "name_ar": "م. وسام النظاري",
    "name_en": "Wesam Al-Nadhari",
    "role_ar": "مطور المنصة والتطبيق",
    "role_en": "Platform & Application Developer",
    "project_role_ar": "مطور ومهندس المشروع",
    "project_role_en": "Project Developer & Software Engineer",
    "portfolio_url": "https://wesamportfolio-apc1w4s0a-wesam4.vercel.app/",
    "avatar_url": ""
  }'::jsonb,
  TRUE
)
ON CONFLICT (key) DO NOTHING;
