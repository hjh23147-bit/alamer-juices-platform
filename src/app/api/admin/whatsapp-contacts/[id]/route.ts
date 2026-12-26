import { NextRequest } from 'next/server';
import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';
import { requireAdminAuth } from '@/lib/security/session';
import { uuidSchema, whatsappContactInputSchema } from '@/lib/validation/schemas';
import { deleteWhatsAppContact, updateWhatsAppContact } from '@/services/settings.service';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminAuth(request, 'whatsapp.write');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const { id } = await context.params;
    const validId = uuidSchema.parse(id);
    const body = await request.json();
    const parsed = whatsappContactInputSchema.partial().parse(body);
    const contact = await updateWhatsAppContact(validId, parsed, {
      id: auth.user.id,
      email: auth.user.email,
    });
    return jsonNoStore({ contact });
  } catch (err) {
    return handleApiError(err, 'تعذر تحديث رقم واتساب.');
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminAuth(request, 'whatsapp.write');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const { id } = await context.params;
    const validId = uuidSchema.parse(id);
    await deleteWhatsAppContact(validId, { id: auth.user.id, email: auth.user.email });
    return jsonNoStore({ ok: true });
  } catch (err) {
    return handleApiError(err, 'تعذر حذف رقم واتساب.');
  }
}
