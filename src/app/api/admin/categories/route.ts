import { NextRequest } from 'next/server';
import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';
import { requireAdminAuth } from '@/lib/security/session';
import { categoryInputSchema } from '@/lib/validation/schemas';
import { createCategory, listCategories } from '@/services/catalog.service';

export async function GET(request: NextRequest) {
  const auth = await requireAdminAuth(request, 'catalog.read');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const categories = await listCategories({ publicOnly: false });
    return jsonNoStore({ categories });
  } catch (err) {
    return handleApiError(err, 'تعذر جلب الأقسام.');
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminAuth(request, 'catalog.write');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const body = await request.json();
    const parsed = categoryInputSchema.parse(body);
    const category = await createCategory(parsed, { id: auth.user.id, email: auth.user.email });
    return jsonNoStore({ category }, { status: 201 });
  } catch (err) {
    return handleApiError(err, 'تعذر إنشاء القسم.');
  }
}
