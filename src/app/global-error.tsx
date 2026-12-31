'use client';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="ar" dir="rtl">
      <body className="flex min-h-screen items-center justify-center bg-[#FFFDF9] p-6 font-sans text-[#163A5F]">
        <div className="max-w-md space-y-4 rounded-3xl border border-orange-200 bg-white p-8 text-center shadow-lg">
          <h1 className="text-xl font-extrabold">منصة عصائر الأمير</h1>
          <p className="text-sm text-slate-600">
            واجه النظام خطأً مؤقتاً أثناء تحميل البيانات. يرجى إعادة تحميل الصفحة.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            className="rounded-full bg-[#F27A1A] px-6 py-2.5 text-sm font-bold text-white"
          >
            إعادة المحاولة
          </button>
        </div>
      </body>
    </html>
  );
}
