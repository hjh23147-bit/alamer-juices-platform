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
      // ignore
    }
  }
}

async function runSeed() {
  await loadEnvFiles();
  const rawUrl =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL_NON_POOLING ||
    process.env.POSTGRES_URL;
  if (!rawUrl) {
    console.error('ERROR: DATABASE_URL is not set.');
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
    const seedPath = path.resolve(process.cwd(), 'supabase', 'seed.sql');
    const sql = await fs.readFile(seedPath, 'utf8');
    await client.query('BEGIN');
    try {
      await client.query(sql);
      await client.query('COMMIT');
      console.log('Seed completed successfully (draft products, categories, WhatsApp contacts, settings).');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    }
  } finally {
    client.release();
    await pool.end();
  }
}

runSeed().catch((err) => {
  console.error('Seed failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
