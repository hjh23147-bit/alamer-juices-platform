'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  BarChart3,
  ClipboardList,
  Crown,
  ExternalLink,
  FolderTree,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  Package,
  Receipt,
  Settings,
  Tag,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { apiFetch, setClientCsrfToken } from '@/lib/client/api';
import { type AdminRole, getRoleLabelAr, hasPermission, type Permission } from '@/lib/security/rbac';

interface AdminShellProps {
  user: {
    id: string;
    fullName: string;
    email: string;
    role: AdminRole;
    csrfToken: string;
  };
  children: React.ReactNode;
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: Permission;
}

const ADMIN_NAV: NavItem[] = [
  { href: '/admin/dashboard', label: 'لوحة المؤشرات', icon: LayoutDashboard, permission: 'dashboard.read' },
  { href: '/admin/cashier', label: 'لوحة الكاشير', icon: Receipt, permission: 'cashier.read' },
  { href: '/admin/orders', label: 'الطلبات', icon: ClipboardList, permission: 'orders.read' },
  { href: '/admin/categories', label: 'الأقسام', icon: FolderTree, permission: 'catalog.read' },
  { href: '/admin/products', label: 'المنتجات', icon: Package, permission: 'catalog.read' },
  { href: '/admin/offers', label: 'العروض', icon: Tag, permission: 'offers.read' },
  { href: '/admin/delivery', label: 'مناطق التوصيل', icon: Truck, permission: 'delivery.read' },
  { href: '/admin/contacts', label: 'أرقام واتساب', icon: MessageCircle, permission: 'whatsapp.read' },
  { href: '/admin/settings', label: 'إعدادات المتجر', icon: Settings, permission: 'settings.read' },
  { href: '/admin/reports', label: 'التقارير و CSV', icon: BarChart3, permission: 'reports.read' },
  { href: '/admin/users', label: 'حسابات الإدارة', icon: Users, permission: 'users.read' },
  { href: '/admin/audit', label: 'سجل التدقيق', icon: History, permission: 'audit.read' },
];

export function AdminShell({ user, children }: AdminShellProps) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    setClientCsrfToken(user.csrfToken);
  }, [user.csrfToken]);

  const visibleNav = ADMIN_NAV.filter(
    (item) => !item.permission || hasPermission(user.role, item.permission)
  );

  const handleLogout = async () => {
    try {
      await apiFetch('/api/admin/auth/logout', { method: 'POST' });
    } catch {
      // continue cleanup even if session already expired
    } finally {
      setClientCsrfToken(null);
      window.location.href = '/admin/login';
    }
  };

  return (
    <div className="flex min-h-screen bg-[#FFFBF5] text-brand-ivory">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 flex-col border-l border-orange-100 bg-white shadow-sm lg:flex">
        <div className="flex items-center gap-2.5 border-b border-orange-100 px-5 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-gold-light to-brand-gold-dark text-white shadow-sm">
            <Crown className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-extrabold text-brand-ivory">إدارة عصائر الأمير</div>
            <div className="truncate text-[11px] font-bold text-brand-gold-dark">
              {getRoleLabelAr(user.role)}
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-bold transition-colors ${
                  active
                    ? 'bg-gradient-to-l from-brand-gold-dark to-brand-gold text-white shadow-sm'
                    : 'text-brand-muted hover:bg-brand-surface hover:text-brand-ivory'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-orange-100 p-3">
          <div className="rounded-xl border border-orange-100 bg-brand-surface px-3 py-2 text-xs">
            <div className="truncate font-bold text-brand-ivory">{user.fullName}</div>
            <div dir="ltr" className="truncate text-end text-[11px] text-brand-muted">
              {user.email}
            </div>
          </div>
          <div className="flex gap-2">
            <Link
              href="/"
              target="_blank"
              className="btn-ghost flex-1 justify-center px-2.5 py-2 text-xs"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>المتجر</span>
            </Link>
            <button
              type="button"
              data-testid="admin-logout-btn"
              onClick={handleLogout}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>خروج</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/45"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 flex w-72 flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-orange-100 px-4 py-4">
              <span className="text-sm font-extrabold text-brand-gold-dark">إدارة عصائر الأمير</span>
              <button
                type="button"
                aria-label="إغلاق القائمة"
                onClick={() => setSidebarOpen(false)}
                className="rounded-lg p-1.5 text-brand-muted hover:text-brand-ivory"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto p-3">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-bold ${
                      active ? 'bg-brand-gold text-white' : 'text-brand-muted hover:bg-brand-surface'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="border-t border-orange-100 p-3">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 py-2.5 text-xs font-bold text-rose-700"
              >
                <LogOut className="h-4 w-4" />
                <span>تسجيل الخروج</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print flex items-center justify-between border-b border-orange-100 bg-white/95 px-4 py-3 lg:hidden">
          <button
            type="button"
            aria-label="فتح القائمة"
            onClick={() => setSidebarOpen(true)}
            className="rounded-xl border border-orange-200 bg-brand-surface p-2 text-brand-ivory"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-extrabold text-brand-gold-dark">لوحة إدارة عصائر الأمير</span>
          <Link href="/" className="text-xs font-bold text-brand-muted hover:text-brand-gold-dark">
            المتجر
          </Link>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
