import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { OrderConfirmationClient } from '@/components/store/OrderConfirmationClient';
import { getPublicOrderConfirmation } from '@/services/orders.service';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'تأكيد الطلب',
  robots: { index: false, follow: false },
};

export default async function OrderConfirmationPage(props: {
  params: Promise<{ publicId: string }>;
}) {
  const { publicId } = await props.params;
  const data = await getPublicOrderConfirmation(decodeURIComponent(publicId));
  if (!data) notFound();

  return <OrderConfirmationClient data={data} />;
}
