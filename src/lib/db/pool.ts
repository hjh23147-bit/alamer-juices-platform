import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from 'pg';

declare global {
  var __alamerPgPool: Pool | undefined;
}

function getConnectionString(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL environment variable is required to connect to PostgreSQL.');
  }
  return url;
}

export function getPool(): Pool {
  if (!global.__alamerPgPool) {
    const connectionString = getConnectionString();
    const isLocal =
      connectionString.includes('127.0.0.1') ||
      connectionString.includes('localhost') ||
      connectionString.includes('sslmode=disable');

    global.__alamerPgPool = new Pool({
      connectionString,
      max: Number(process.env.DB_POOL_MAX ?? 15),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      // TODO(security): For production remote PostgreSQL connections, enable full mTLS / verify-full SSL certificates.
      ssl: isLocal ? false : { rejectUnauthorized: true },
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
