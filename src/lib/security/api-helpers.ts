import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { isDatabaseUnavailableError } from '@/lib/db/pool';
import { jsonNoStore } from './headers';

export function handleApiError(err: unknown, fallbackMessage = 'حدث خطأ غير متوقع.'): NextResponse {
  if (err instanceof ZodError) {
    const firstIssue = err.issues[0];
    return jsonNoStore(
      {
        error: firstIssue?.message || 'البيانات المدخلة غير صالحة.',
        issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      },
      { status: 400 }
    );
  }

  if (isDatabaseUnavailableError(err)) {
    return jsonNoStore(
      {
        error:
          'قاعدة البيانات السحابية غير متصلة حالياً. يرجى التحقق من إعدادات قاعدة البيانات في Vercel ثم المحاولة مجدداً.',
        code: 'DB_UNAVAILABLE',
      },
      { status: 503 }
    );
  }

  // PostgreSQL known constraint error codes (never expose raw SQL or schema internals!)
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const pgCode = String((err as { code?: unknown }).code ?? '');
    if (pgCode === '23505') {
      return jsonNoStore({ error: 'القيمة المدخلة مستخدمة بالفعل (تكرار غير مسموح).' }, { status: 409 });
    }
    if (pgCode === '23503') {
      return jsonNoStore({ error: 'لا يمكن تنفيذ العملية لارتباط العنصر ببيانات أخرى.' }, { status: 409 });
    }
    if (pgCode === '22P02') {
      return jsonNoStore({ error: 'صيغة المعرف أو البيانات غير صالحة.' }, { status: 400 });
    }
  }

  if (err instanceof Error) {
    // Only return safe domain errors written in Arabic or explicit status errors
    if ('status' in err && typeof (err as { status?: unknown }).status === 'number') {
      const custom = err as Error & { status: number; code?: string; details?: unknown };
      return jsonNoStore(
        { error: custom.message, code: custom.code, details: custom.details },
        { status: custom.status }
      );
    }
    if (/[\u0600-\u06FF]/.test(err.message)) {
      return jsonNoStore({ error: err.message }, { status: 400 });
    }
  }

  // Log diagnostic safely without user secrets
  console.error('[API Error]', err instanceof Error ? err.message : 'Unknown error');
  return jsonNoStore({ error: fallbackMessage }, { status: 500 });
}
