'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Crown, Lock, LogIn } from 'lucide-react';
import { apiFetch, getClientCsrfToken, setClientCsrfToken } from '@/lib/client/api';

export default function AdminLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Initialize CSRF cookie before form submission
    getClientCsrfToken().catch(() => undefined);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);

    try {
      const res = await apiFetch<{ user: { role: string }; csrfToken: string }>(
        '/api/admin/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ email: email.trim(), password }),
        }
      );
      setClientCsrfToken(res.csrfToken);
      // Full navigation ensures clean server-verified admin session state
      window.location.href = '/admin/dashboard';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تسجيل الدخول.');
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#FFFDF9] via-brand-surface to-[#FFEAD0] px-4 py-12">
      <div className="card-luxury w-full max-w-md space-y-6 p-7 sm:p-9">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-gold-light to-brand-gold-dark text-white shadow-gold">
            <Crown className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-brand-ivory">لوحة إدارة عصائر الأمير</h1>
          <p className="mt-1 text-xs text-brand-muted">
            سجّل الدخول بحساب الإدارة المعتمد للوصول إلى لوحة التحكم.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            data-testid="login-error"
            className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-bold text-rose-800"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="admin_email" className="mb-1.5 block text-xs font-bold text-brand-ivory">
              اسم المستخدم أو البريد الإلكتروني
            </label>
            <input
              id="admin_email"
              name="email"
              type="text"
              dir="ltr"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="wesam"
              className="input-luxury text-end"
            />
          </div>

          <div>
            <label htmlFor="admin_password" className="mb-1.5 block text-xs font-bold text-brand-ivory">
              كلمة المرور
            </label>
            <input
              id="admin_password"
              name="password"
              type="password"
              dir="ltr"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-luxury text-end"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            data-testid="admin-login-submit"
            className="btn-gold w-full justify-center py-3.5"
          >
            <LogIn className="h-4 w-4" />
            <span>{submitting ? 'جاري التحقق...' : 'تسجيل الدخول'}</span>
          </button>
        </form>

        <div className="flex items-center justify-between border-t border-orange-100 pt-4 text-xs text-brand-muted">
          <span className="inline-flex items-center gap-1">
            <Lock className="h-3.5 w-3.5 text-brand-gold" />
            دخول محمي بصلاحيات الدور
          </span>
          <Link href="/" className="font-bold text-brand-gold hover:underline">
            العودة للمتجر
          </Link>
        </div>
      </div>
    </div>
  );
}
