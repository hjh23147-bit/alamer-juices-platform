import type { MetadataRoute } from 'next';
import { listCategories, listPublicProducts } from '@/services/catalog.service';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${baseUrl}/menu`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${baseUrl}/about`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${baseUrl}/app-info`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${baseUrl}/developer`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${baseUrl}/contact`, lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${baseUrl}/policies`, lastModified: now, changeFrequency: 'monthly', priority: 0.4 },
  ];

  try {
    const [categories, products] = await Promise.all([
      listCategories({ publicOnly: true }),
      listPublicProducts(),
    ]);

    const categoryUrls: MetadataRoute.Sitemap = categories.map((c) => ({
      url: `${baseUrl}/category/${encodeURIComponent(c.slug)}`,
      lastModified: new Date(c.updated_at),
      changeFrequency: 'weekly',
      priority: 0.8,
    }));

    const productUrls: MetadataRoute.Sitemap = products.map((p) => ({
      url: `${baseUrl}/product/${encodeURIComponent(p.slug)}`,
      lastModified: new Date(p.updated_at),
      changeFrequency: 'daily',
      priority: 0.85,
    }));

    return [...staticRoutes, ...categoryUrls, ...productUrls];
  } catch {
    return staticRoutes;
  }
}
