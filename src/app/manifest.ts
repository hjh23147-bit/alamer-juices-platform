import type { MetadataRoute } from 'next';
import { getStoreSettings } from '@/services/settings.service';

export const dynamic = 'force-dynamic';

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  let name = 'عصائر الأمير – Alamer Juices';
  let shortName = 'عصائر الأمير';
  let description = 'عصائر طبيعية، كوكتيلات طازجة، خلطات مميزة، سندويشات ووجبات خفيفة.';
  let backgroundColor = '#FFFFFF';
  let themeColor = '#F27A1A';
  let customLogo = '';

  try {
    const settings = await getStoreSettings();
    name = `${settings.store_identity.name_ar} – ${settings.store_identity.name_en}`;
    shortName = settings.store_identity.name_ar;
    description = settings.store_identity.tagline;
    backgroundColor = settings.store_identity.primary_color || backgroundColor;
    themeColor = settings.store_identity.accent_color || themeColor;
    customLogo = settings.store_identity.logo_url || '';
  } catch {
    // default manifest values
  }

  const icons: MetadataRoute.Manifest['icons'] = [
    {
      src: '/icons/icon-192.png',
      sizes: '192x192',
      type: 'image/png',
      purpose: 'any',
    },
    {
      src: '/icons/icon-512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'maskable',
    },
  ];

  if (customLogo) {
    icons.unshift({
      src: customLogo,
      sizes: '512x512',
      type: 'image/webp',
      purpose: 'any',
    });
  }

  return {
    name,
    short_name: shortName,
    description,
    start_url: '/',
    display: 'standalone',
    dir: 'rtl',
    lang: 'ar',
    orientation: 'portrait-primary',
    background_color: backgroundColor,
    theme_color: themeColor,
    categories: ['food', 'shopping'],
    icons,
  };
}
