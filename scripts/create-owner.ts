import fs from 'fs/promises';
import path from 'path';
import readline from 'readline/promises';
import { stdin as input, stdout as output } from 'process';
import { Pool } from 'pg';
import { hashPassword, validatePasswordStrength } from '../src/lib/security/password';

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

async function createOwner() {
  await loadEnvFiles();
  const rawUrl =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL_NON_POOLING ||
    process.env.POSTGRES_URL;
  if (!rawUrl) {
    console.error('ERROR: DATABASE_URL is not set.');
    process.exit(1);
  }

  let email = process.env.OWNER_EMAIL?.trim().toLowerCase() ?? '';
  let username = process.env.OWNER_USERNAME?.trim().toLowerCase() || null;
  let fullName = process.env.OWNER_FULL_NAME?.trim() ?? '';
  let password = process.env.OWNER_PASSWORD ?? '';

  if (!email || !fullName || !password) {
    const rl = readline.createInterface({ input, output });
    try {
      if (!fullName) {
        fullName = (await rl.question('اسم المالك الكامل (Full Name): ')).trim();
      }
      if (!username) {
        const rawUser = (await rl.question('اسم المستخدم للدخول (اختياري، مثل wesam): ')).trim().toLowerCase();
        username = rawUser || null;
      }
      if (!email) {
        email = (await rl.question('البريد الإلكتروني للمالك (Email): ')).trim().toLowerCase();
      }
      if (!password) {
        password = await rl.question('كلمة مرور قوية (8+ أحرف، يُفضّل 12+): ');
      }
    } finally {
      rl.close();
    }
  }

  if (!fullName || fullName.length < 2) {
    console.error('ERROR: Full name is required.');
    process.exit(1);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('ERROR: Valid email is required.');
    process.exit(1);
  }

  const strength = validatePasswordStrength(password, [email, fullName, 'alamer']);
  if (!strength.valid) {
    console.error(`ERROR: Weak password — ${strength.reason}`);
    process.exit(1);
  }

  const passwordHash = await hashPassword(password);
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

  try {
    const res = await pool.query<{ id: string; email: string; username: string | null }>(
      `INSERT INTO admin_users (full_name, username, email, password_hash, role, is_active)
       VALUES ($1, $2, $3, $4, 'OWNER', TRUE)
       ON CONFLICT (email) DO UPDATE
         SET full_name = EXCLUDED.full_name,
             username = COALESCE(EXCLUDED.username, admin_users.username),
             password_hash = EXCLUDED.password_hash,
             role = 'OWNER',
             is_active = TRUE,
             failed_login_attempts = 0,
             locked_until = NULL
       RETURNING id, email, username`,
      [fullName, username, email, passwordHash]
    );
    console.log(
      `OWNER account ready: username=${res.rows[0]?.username ?? '-'} email=${res.rows[0]?.email} (id: ${res.rows[0]?.id})`
    );
  } finally {
    await pool.end();
  }
}

createOwner().catch((err) => {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('ECONNREFUSED')) {
    console.error('تعذر الاتصال بقاعدة البيانات PostgreSQL (الخادم متوقف).');
    console.error('شغّل قاعدة البيانات المحلية أولاً عبر: npm run db:start  (أو .\\scripts\\db-start.ps1)');
  } else {
    console.error('Failed to create OWNER:', msg);
  }
  process.exit(1);
});
