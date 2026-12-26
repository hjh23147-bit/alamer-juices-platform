import { NextRequest } from 'next/server';
import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';
import { requireAdminAuth } from '@/lib/security/session';
import { whatsappContactInputSchema } from '@/lib/validation/schemas';
import { createWhatsAppContact, listWhatsAppContacts } from '@/services/settings.service';

export async function GET(request: NextRequest) {
  const auth = await requireAdminAuth(request, 'whatsapp.read');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const contacts = await listWhatsAppContacts(false);
    return jsonNoStore({ contacts });
  } catch (err) {
    return handleApiError(err, 'تعذر جلب أرقام واتساب.');
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminAuth(request, 'whatsapp.write');
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  try {
    const body = await request.json();
    const parsed = whatsappContactInputSchema.parse(body);
    const contact = await createWhatsAppContact(parsed, {
      id: auth.user.id,
      email: auth.user.email,
    });
    return jsonNoStore({ contact }, { status: 201 });
  } catch (err) {
    return handleApiError(err, 'تعذر إضافة رقم واتساب.');
  }
}
