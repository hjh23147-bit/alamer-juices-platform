'use client';

import Link from 'next/link';
import { Crown, RefreshCw } from 'lucide-react';

export default function AppError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4 py-12">
      <div className="card-luxury max-w-md space-y-4 p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-surface text-brand-gold">
          <Crown className="h-8 w-8" />
        </div>
        <h1 className="text-xl font-extrabold text-brand-ivory">حدث خلل مؤقت في عرض الصفحة</h1>
        <p className="text-sm leading-relaxed text-brand-muted">
          نعتذر عن هذا الانقطاع المؤقت. يمكنك إعادة المحاولة الآن أو العودة إلى الصفحة الرئيسية.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button type="button" onClick={() => reset()} className="btn-gold px-5 py-2.5 text-xs">
            <RefreshCw className="h-4 w-4" />
            <span>إعادة المحاولة</span>
          </button>
          <Link href="/" className="btn-outline-gold px-5 py-2.5 text-xs">
            الصفحة الرئيسية
          </Link>
        </div>
      </div>
    </div>
  );
}
