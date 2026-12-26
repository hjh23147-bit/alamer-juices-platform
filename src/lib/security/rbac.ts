export type AdminRole = 'OWNER' | 'ADMIN' | 'CASHIER' | 'ORDER_MANAGER' | 'CATALOG_EDITOR';

export type Permission =
  | 'dashboard.read'
  | 'cashier.read'
  | 'cashier.invoice'
  | 'orders.read'
  | 'orders.update_status'
  | 'orders.internal_notes'
  | 'catalog.read'
  | 'catalog.write'
  | 'offers.read'
  | 'offers.write'
  | 'delivery.read'
  | 'delivery.write'
  | 'whatsapp.read'
  | 'whatsapp.write'
  | 'settings.read'
  | 'settings.write'
  | 'reports.read'
  | 'reports.export'
  | 'users.read'
  | 'users.write'
  | 'audit.read';

const ROLE_PERMISSIONS: Record<AdminRole, ReadonlySet<Permission>> = {
  OWNER: new Set<Permission>([
    'dashboard.read',
    'cashier.read',
    'cashier.invoice',
    'orders.read',
    'orders.update_status',
    'orders.internal_notes',
    'catalog.read',
    'catalog.write',
    'offers.read',
    'offers.write',
    'delivery.read',
    'delivery.write',
    'whatsapp.read',
    'whatsapp.write',
    'settings.read',
    'settings.write',
    'reports.read',
    'reports.export',
    'users.read',
    'users.write',
    'audit.read',
  ]),
  ADMIN: new Set<Permission>([
    'dashboard.read',
    'cashier.read',
    'cashier.invoice',
    'orders.read',
    'orders.update_status',
    'orders.internal_notes',
    'catalog.read',
    'catalog.write',
    'offers.read',
    'offers.write',
    'delivery.read',
    'delivery.write',
    'whatsapp.read',
    'whatsapp.write',
    'settings.read',
    'settings.write',
    'reports.read',
    'reports.export',
  ]),
  CASHIER: new Set<Permission>([
    'dashboard.read',
    'cashier.read',
    'cashier.invoice',
    'orders.read',
    'orders.update_status',
    'orders.internal_notes',
  ]),
  ORDER_MANAGER: new Set<Permission>([
    'dashboard.read',
    'cashier.read',
    'orders.read',
    'orders.update_status',
    'orders.internal_notes',
  ]),
  CATALOG_EDITOR: new Set<Permission>([
    'dashboard.read',
    'catalog.read',
    'catalog.write',
  ]),
};

export function hasPermission(role: AdminRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}

export function getRoleLabelAr(role: AdminRole): string {
  switch (role) {
    case 'OWNER':
      return 'المالك';
    case 'ADMIN':
      return 'مدير المتجر';
    case 'CASHIER':
      return 'الكاشير';
    case 'ORDER_MANAGER':
      return 'مسؤول الطلبات';
    case 'CATALOG_EDITOR':
      return 'محرر الكتالوج';
  }
}

export const ADMIN_ROLES: AdminRole[] = [
  'OWNER',
  'ADMIN',
  'CASHIER',
  'ORDER_MANAGER',
  'CATALOG_EDITOR',
];
