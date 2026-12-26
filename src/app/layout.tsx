import type { Metadata, Viewport } from 'next';
import './globals.css';
import { getStoreSettings } from '@/services/settings.service';
import { CartProvider } from '@/components/shared/CartProvider';
import { PwaRegister } from '@/components/shared/PwaRegister';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  try {
    const settings = await getStoreSettings();
    const id = settings.store_identity;
    const title = `${id.name_ar} – ${id.name_en}`;
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://127.0.0.1:3000';
    return {
      metadataBase: new URL(appUrl),
      title: {
        default: title,
        template: `%s | ${id.name_ar}`,
      },
      description: id.tagline,
      manifest: '/manifest.webmanifest',
      icons: {
        icon: '/icons/icon-192.png',
        shortcut: '/icons/icon-192.png',
        apple: '/icons/icon-192.png',
      },
      appleWebApp: {
        capable: true,
        statusBarStyle: 'black-translucent',
        title: id.name_ar,
      },
      openGraph: {
        type: 'website',
        locale: 'ar_YE',
        siteName: title,
        title,
        description: id.tagline,
      },
    };
  } catch {
    return {
      title: 'عصائر الأمير – Alamer Juices',
      description: 'عصائر طبيعية، كوكتيلات طازجة، خلطات مميزة، سندويشات ووجبات خفيفة.',
      manifest: '/manifest.webmanifest',
    };
  }
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#FFF7EB',
};

function hexToRgbChannels(val: string | undefined, fallbackRgb: string): string {
  if (val && /^#[0-9a-fA-F]{6}$/.test(val.trim())) {
    const clean = val.trim().slice(1);
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `${r} ${g} ${b}`;
  }
  return fallbackRgb;
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let primaryRgb = '255 255 255';
  let accentRgb = '242 122 26';
  let textRgb = '22 58 95';

  try {
    const settings = await getStoreSettings();
    primaryRgb = hexToRgbChannels(settings.store_identity.primary_color, primaryRgb);
    accentRgb = hexToRgbChannels(settings.store_identity.accent_color, accentRgb);
    textRgb = hexToRgbChannels(settings.store_identity.text_color, textRgb);
  } catch {
    // fallback to defaults when DB is unavailable during static analysis
  }

  return (
    <html
      lang="ar"
      dir="rtl"
      style={
        {
          '--brand-bg-rgb': primaryRgb,
          '--brand-accent-rgb': accentRgb,
          '--brand-text-rgb': textRgb,
        } as React.CSSProperties
      }
    >
      <body className="min-h-screen bg-brand-black text-brand-ivory antialiased selection:bg-brand-gold selection:text-white">
        <CartProvider>
          <PwaRegister />
          {children}
        </CartProvider>
      </body>
    </html>
  );
}
