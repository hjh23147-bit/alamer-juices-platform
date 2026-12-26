import { NextRequest } from 'next/server';
import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';
import { requireAdminAuth } from '@/lib/security/session';
import { productInputSchema, uuidSchema } from '@/lib/validation/schemas';
import { deleteProduct, getAdminProductById, updateProduct } from '@/services/catalog.service';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminAuth(request, 'catalog.read');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const { id } = await context.params;
    const validId = uuidSchema.parse(id);
    const product = await getAdminProductById(validId);
    if (!product) return jsonNoStore({ error: 'المنتج غير موجود.' }, { status: 404 });
    return jsonNoStore({ product });
  } catch (err) {
    return handleApiError(err, 'تعذر جلب المنتج.');
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminAuth(request, 'catalog.write');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const { id } = await context.params;
    const validId = uuidSchema.parse(id);
    const body = await request.json();
    const parsed = productInputSchema.parse(body);
    const product = await updateProduct(validId, parsed, {
      id: auth.user.id,
      email: auth.user.email,
    });
    return jsonNoStore({ product });
  } catch (err) {
    return handleApiError(err, 'تعذر تحديث المنتج.');
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminAuth(request, 'catalog.write');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const { id } = await context.params;
    const validId = uuidSchema.parse(id);
    await deleteProduct(validId, { id: auth.user.id, email: auth.user.email });
    return jsonNoStore({ ok: true });
  } catch (err) {
    return handleApiError(err, 'تعذر حذف المنتج.');
  }
}
