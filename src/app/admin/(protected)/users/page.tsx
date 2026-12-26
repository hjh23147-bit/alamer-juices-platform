'use client';

import { useCallback, useEffect, useState } from 'react';
import { Shield, UserPlus } from 'lucide-react';
import { apiFetch } from '@/lib/client/api';
import { ADMIN_ROLES, type AdminRole, getRoleLabelAr } from '@/lib/security/rbac';
import { type AdminUserPublic } from '@/services/auth.service';

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUserPublic[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<AdminRole>('ORDER_MANAGER');

  const load = useCallback(async () => {
    try {
      const data = await apiFetch<{ users: AdminUserPublic[] }>('/api/admin/users');
      setUsers(data.users);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'هذه الصفحة مخصصة للمالك فقط.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await apiFetch('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          full_name: fullName.trim(),
          email: email.trim().toLowerCase(),
          password,
          role,
          is_active: true,
        }),
      });
      setFullName('');
      setEmail('');
      setPassword('');
      setMessage('تم إنشاء حساب المستخدم بنجاح.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إنشاء الحساب.');
    }
  };

  const toggleActive = async (u: AdminUserPublic) => {
    setError(null);
    try {
      await apiFetch(`/api/admin/users/${u.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: !u.is_active }),
      });
      setMessage(u.is_active ? 'تم تعطيل الحساب وإلغاء جميع جلساته.' : 'تم تفعيل الحساب.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحديث الحساب.');
    }
  };

  const changeRole = async (u: AdminUserPublic, nextRole: AdminRole) => {
    setError(null);
    try {
      await apiFetch(`/api/admin/users/${u.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ role: nextRole }),
      });
      setMessage('تم تحديث الدور بنجاح.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تغيير الدور.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Shield className="h-6 w-6 text-brand-gold" />
        <div>
          <h1 className="text-2xl font-extrabold text-brand-ivory">حسابات الإدارة والصلاحيات</h1>
          <p className="text-xs text-brand-muted">
            مخصصة للمالك فقط — يتم فرض الصلاحيات في الخادم وقاعدة البيانات، وتُلغى جلسات أي حساب يُعطَّل فوراً.
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-bold text-rose-800">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-bold text-emerald-800">
          {message}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={handleCreate} className="card-luxury h-fit space-y-3.5 p-5 lg:col-span-5">
          <h2 className="text-base font-extrabold text-brand-gold">إنشاء حساب إداري جديد</h2>
          <div>
            <label className="mb-1 block text-xs font-bold">الاسم الكامل *</label>
            <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="input-luxury text-xs" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">البريد الإلكتروني *</label>
            <input
              type="email"
              dir="ltr"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-luxury text-end text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">كلمة مرور قوية (8+ أحرف، يُفضّل 12+) *</label>
            <input
              type="password"
              dir="ltr"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-luxury text-end text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">الدور *</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as AdminRole)}
              className="input-luxury text-xs"
            >
              {ADMIN_ROLES.map((r) => (
                <option key={r} value={r}>
                  {getRoleLabelAr(r)} ({r})
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="btn-gold w-full justify-center py-2.5 text-xs">
            <UserPlus className="h-4 w-4" />
            <span>إنشاء الحساب</span>
          </button>
        </form>

        <div className="card-luxury space-y-3 p-5 lg:col-span-7">
          <h2 className="text-base font-extrabold text-brand-ivory">المستخدمون ({users.length})</h2>
          {users.map((u) => (
            <div
              key={u.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-orange-100 bg-brand-surface/70 p-4 text-xs"
            >
              <div>
                <div className="flex items-center gap-2">
                  <strong className="text-sm text-brand-ivory">{u.full_name}</strong>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      u.is_active
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {u.is_active ? 'نشط' : 'معطّل'}
                  </span>
                </div>
                <div dir="ltr" className="mt-0.5 text-end font-mono text-[11px] text-brand-muted">
                  {u.email}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <select
                  aria-label="تغيير الدور"
                  value={u.role}
                  onChange={(e) => changeRole(u, e.target.value as AdminRole)}
                  className="rounded-lg border border-orange-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-brand-ivory"
                >
                  {ADMIN_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {getRoleLabelAr(r)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => toggleActive(u)}
                  className="btn-ghost px-3 py-1.5 text-[11px]"
                >
                  {u.is_active ? 'تعطيل' : 'تفعيل'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
