import { hasDatabaseConfig, query } from '@/lib/db/pool';
import { jsonNoStore } from '@/lib/security/headers';

export async function GET() {
  if (!hasDatabaseConfig()) {
    return jsonNoStore(
      {
        ok: false,
        database: 'disconnected',
        reason: 'missing_database_url',
      },
      { status: 503 }
    );
  }

  try {
    await query('SELECT 1');
    const tbl = await query<{ ok: boolean }>(
      `SELECT to_regclass('public.products') IS NOT NULL AS ok`
    );
    const tablesReady = Boolean(tbl.rows[0]?.ok);
    if (!tablesReady) {
      return jsonNoStore(
        {
          ok: true,
          database: 'connected',
          tablesReady: false,
          reason: 'migrations_required',
        },
        { status: 200 }
      );
    }
    return jsonNoStore({ ok: true, database: 'connected', tablesReady: true });
  } catch (err) {
    const code =
      err && typeof err === 'object' && 'code' in err
        ? String((err as { code?: string }).code ?? '')
        : '';
    return jsonNoStore(
      {
        ok: false,
        database: 'disconnected',
        reason: 'connection_failed',
        errorCode: code || undefined,
      },
      { status: 503 }
    );
  }
}
