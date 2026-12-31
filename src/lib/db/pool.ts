import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from 'pg';

declare global {
  var __alamerPgPool: Pool | undefined;
}

function getRawConnectionString(): string | undefined {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.POSTGRES_URL_NON_POOLING ||
    undefined
  );
}

export function hasDatabaseConfig(): boolean {
  return Boolean(getRawConnectionString());
}

export function isDatabaseUnavailableError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string; errno?: string };
  const code = String(e.code ?? e.errno ?? '');
  const msg = String(e.message ?? '');
  if (
    code === 'ECONNREFUSED' ||
    code === 'ENOTFOUND' ||
    code === 'ETIMEDOUT' ||
    code === 'ECONNRESET' ||
    code === 'EACCES' ||
    code === 'XX000' ||
    code === '42P01' || // undefined_table (fresh unmigrated DB)
    code === '28P01' || // invalid_password
    code === '3D000' // invalid_catalog_name
  ) {
    return true;
  }
  return (
    msg.includes('DATABASE_URL') ||
    msg.includes('tenant/user') ||
    msg.includes('timeout expired') ||
    msg.includes('ECONNREFUSED') ||
    msg.includes('ENOTFOUND') ||
    msg.includes('does not exist')
  );
}

function getConnectionString(): string {
  const url = getRawConnectionString();
  if (!url) {
    throw new Error(
      'DATABASE_URL (or POSTGRES_URL) environment variable is required to connect to PostgreSQL.'
    );
  }
  return url;
}

export function getPool(): Pool {
  if (!global.__alamerPgPool) {
    const rawUrl = getConnectionString();
    const isLocal =
      rawUrl.includes('127.0.0.1') ||
      rawUrl.includes('localhost') ||
      rawUrl.includes('sslmode=disable');

    // Strip sslmode query parameter when providing explicit SSL config to pg
    let connectionString = rawUrl;
    if (!isLocal) {
      try {
        const parsed = new URL(rawUrl);
        parsed.searchParams.delete('sslmode');
        parsed.searchParams.delete('supa');
        connectionString = parsed.toString();
      } catch {
        // keep rawUrl if non-standard
      }
    }

    const isSupabasePooler = rawUrl.includes('.supabase.com') || rawUrl.includes('.supabase.co');

    global.__alamerPgPool = new Pool({
      connectionString,
      max: Number(process.env.DB_POOL_MAX ?? (process.env.VERCEL ? 5 : 15)),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 15_000,
      // TODO(security): Supply explicit Supabase root CA certificate via PGSSLROOTCERT for full verify-full verification on pooler endpoints.
      ssl: isLocal ? false : { rejectUnauthorized: !isSupabasePooler },
    });
  }
  return global.__alamerPgPool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  return getPool().query<T>(text, params);
}

export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // ignore rollback failure when connection already dropped
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function closePool(): Promise<void> {
  if (global.__alamerPgPool) {
    await global.__alamerPgPool.end();
    global.__alamerPgPool = undefined;
  }
}
