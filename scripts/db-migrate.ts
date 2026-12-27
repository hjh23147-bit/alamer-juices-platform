import fs from 'fs/promises';
import path from 'path';
import { Pool } from 'pg';

async function loadEnvFiles() {
  for (const filename of ['.env.local', '.env']) {
    const filePath = path.resolve(process.cwd(), filename);
    try {
      const content = await fs.readFile(filePath, 'utf8');
      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) continue;
        const eqIdx = line.indexOf('=');
        if (eqIdx === -1) continue;
        const key = line.slice(0, eqIdx).trim();
        const val = line.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
        if (!(key in process.env)) {
          process.env[key] = val;
        }
      }
    } catch {
      // file does not exist
    }
  }
}

async function runMigrations() {
  await loadEnvFiles();
  const rawUrl =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL_NON_POOLING ||
    process.env.POSTGRES_URL;
  if (!rawUrl) {
    console.error('ERROR: DATABASE_URL is not set. Please configure .env.local or environment variables.');
    process.exit(1);
  }

  const isLocal =
    rawUrl.includes('127.0.0.1') ||
    rawUrl.includes('localhost') ||
    rawUrl.includes('sslmode=disable');

  let connectionString = rawUrl;
  if (!isLocal) {
    try {
      const parsed = new URL(rawUrl);
      parsed.searchParams.delete('sslmode');
      parsed.searchParams.delete('supa');
      connectionString = parsed.toString();
    } catch {
      // keep rawUrl
    }
  }

  const isSupabase = rawUrl.includes('.supabase.com') || rawUrl.includes('.supabase.co');

  const pool = new Pool({
    connectionString,
    ssl: isLocal ? false : { rejectUnauthorized: !isSupabase },
  });

  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS _schema_migrations (
        filename TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const migrationsDir = path.resolve(process.cwd(), 'supabase', 'migrations');
    const files = (await fs.readdir(migrationsDir))
      .filter((f) => f.endsWith('.sql'))
      .sort();

    for (const file of files) {
      const exists = await client.query(
        'SELECT 1 FROM _schema_migrations WHERE filename = $1',
        [file]
      );
      if (exists.rowCount && exists.rowCount > 0) {
        console.log(`[skip] ${file} already applied`);
        continue;
      }

      const sql = await fs.readFile(path.join(migrationsDir, file), 'utf8');
      console.log(`[apply] ${file}...`);
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('INSERT INTO _schema_migrations (filename) VALUES ($1)', [file]);
        await client.query('COMMIT');
        console.log(`[done] ${file}`);
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      }
    }
    console.log('All migrations completed successfully.');
  } finally {
    client.release();
    await pool.end();
  }
}

runMigrations().catch((err) => {
  console.error('Migration failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
