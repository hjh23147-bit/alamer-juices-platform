import { notFound } from 'next/navigation';
import { ProductForm } from '@/components/admin/ProductForm';
import { getAdminProductById } from '@/services/catalog.service';

export const dynamic = 'force-dynamic';

export default async function EditProductPage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  const product = await getAdminProductById(id);
  if (!product) notFound();

  return <ProductForm existingProduct={product} />;
}
