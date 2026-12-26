import { redirect } from 'next/navigation';
import { AdminShell } from '@/components/admin/AdminShell';
import { getCurrentAdminSession } from '@/lib/security/session';

export const dynamic = 'force-dynamic';

export default async function ProtectedAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getCurrentAdminSession();
  if (!session) {
    redirect('/admin/login');
  }

  return (
    <AdminShell
      user={{
        id: session.id,
        fullName: session.fullName,
        email: session.email,
        role: session.role,
        csrfToken: session.csrfToken,
      }}
    >
      {children}
    </AdminShell>
  );
}
