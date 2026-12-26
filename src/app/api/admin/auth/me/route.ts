import { jsonNoStore } from '@/lib/security/headers';
import { getCurrentAdminSession } from '@/lib/security/session';

export async function GET() {
  const session = await getCurrentAdminSession();
  if (!session) {
    return jsonNoStore({ authenticated: false, user: null }, { status: 401 });
  }
  return jsonNoStore({
    authenticated: true,
    user: {
      id: session.id,
      full_name: session.fullName,
      email: session.email,
      role: session.role,
    },
    csrfToken: session.csrfToken,
  });
}
