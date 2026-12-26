import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ProductDetailClient } from '@/components/store/ProductDetailClient';
import { getPublicProductBySlug } from '@/services/catalog.service';
import { getStoreSettings } from '@/services/settings.service';

export const dynamic = 'force-dynamic';

export async function generateMetadata(props: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await props.params;
  const product = await getPublicProductBySlug(decodeURIComponent(slug));
  if (!product) return { title: 'المنتج غير موجود' };
  const primaryImg = product.image_urls[0]?.url;
  return {
    title: product.name_ar,
    description: product.description || `اطلب ${product.name_ar} الآن من منصة عصائر الأمير.`,
    openGraph: {
      title: product.name_ar,
      description: product.description || `اطلب ${product.name_ar} الآن من منصة عصائر الأمير.`,
      images: primaryImg ? [primaryImg] : undefined,
    },
  };
}

export default async function ProductDetailPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const [product, settings] = await Promise.all([
    getPublicProductBySlug(decodeURIComponent(slug)),
    getStoreSettings(),
  ]);

  if (!product) notFound();

  return <ProductDetailClient product={product} currency={settings.currency_config} />;
}
