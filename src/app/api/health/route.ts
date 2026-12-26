import { query } from '@/lib/db/pool';
import { jsonNoStore } from '@/lib/security/headers';

export async function GET() {
  try {
    await query('SELECT 1');
    return jsonNoStore({ ok: true, database: 'connected' });
  } catch {
    return jsonNoStore({ ok: false, database: 'disconnected' }, { status: 503 });
  }
}
