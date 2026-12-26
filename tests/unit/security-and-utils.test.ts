import { describe, expect, it } from 'vitest';
import { hashPassword, validatePasswordStrength, verifyPassword } from '@/lib/security/password';
import { hasPermission } from '@/lib/security/rbac';
import { detectImageMagicBytes, resolveSafeUploadPath } from '@/lib/storage/media';
import {
  escapeCsvCell,
  evaluateStoreOpenStatus,
  normalizeArabicSearch,
} from '@/lib/utils/arabic';

describe('Security, RBAC, Media Validation & Arabic Utilities', () => {
  it('enforces strong password rules and verifies scrypt hashes', async () => {
    expect(validatePasswordStrength('123456').valid).toBe(false);
    expect(validatePasswordStrength('password123').valid).toBe(false);
    expect(validatePasswordStrength('Alamer#Juice-Sanaa-2026!').valid).toBe(true);

    const hash = await hashPassword('Alamer#Juice-Sanaa-2026!');
    expect(hash.startsWith('scrypt$')).toBe(true);
    expect(await verifyPassword('Alamer#Juice-Sanaa-2026!', hash)).toBe(true);
    expect(await verifyPassword('WrongPassword!123', hash)).toBe(false);
  });

  it('enforces strict RBAC boundaries per Section 4', () => {
    expect(hasPermission('OWNER', 'users.write')).toBe(true);
    expect(hasPermission('OWNER', 'audit.read')).toBe(true);

    expect(hasPermission('ADMIN', 'catalog.write')).toBe(true);
    expect(hasPermission('ADMIN', 'orders.update_status')).toBe(true);
    expect(hasPermission('ADMIN', 'users.write')).toBe(false);

    expect(hasPermission('ORDER_MANAGER', 'orders.read')).toBe(true);
    expect(hasPermission('ORDER_MANAGER', 'orders.update_status')).toBe(true);
    expect(hasPermission('ORDER_MANAGER', 'catalog.write')).toBe(false);
    expect(hasPermission('ORDER_MANAGER', 'whatsapp.write')).toBe(false);
    expect(hasPermission('ORDER_MANAGER', 'settings.write')).toBe(false);

    expect(hasPermission('CATALOG_EDITOR', 'catalog.write')).toBe(true);
    expect(hasPermission('CATALOG_EDITOR', 'orders.update_status')).toBe(false);
    expect(hasPermission('CATALOG_EDITOR', 'whatsapp.write')).toBe(false);
    expect(hasPermission('CATALOG_EDITOR', 'users.write')).toBe(false);

    // CASHIER RBAC boundaries
    expect(hasPermission('CASHIER', 'cashier.read')).toBe(true);
    expect(hasPermission('CASHIER', 'cashier.invoice')).toBe(true);
    expect(hasPermission('CASHIER', 'orders.read')).toBe(true);
    expect(hasPermission('CASHIER', 'orders.update_status')).toBe(true);
    expect(hasPermission('CASHIER', 'catalog.write')).toBe(false);
    expect(hasPermission('CASHIER', 'settings.write')).toBe(false);
    expect(hasPermission('CASHIER', 'whatsapp.write')).toBe(false);
    expect(hasPermission('CASHIER', 'users.write')).toBe(false);
  });

  it('normalizes Arabic spelling variants for forgiving search', () => {
    expect(normalizeArabicSearch('عَصِير البُخَارة')).toBe('عصير البخاره');
    expect(normalizeArabicSearch('إضافات وأحجام')).toBe('اضافات واحجام');
    expect(normalizeArabicSearch('موسمى')).toBe('موسمي');
  });

  it('validates image magic bytes and rejects path traversal & executable payloads', () => {
    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const jpgHeader = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const fakeSvg = Buffer.from('<svg onload="alert(1)">', 'utf8');
    const fakeExe = Buffer.from('MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00', 'binary');

    expect(detectImageMagicBytes(pngHeader)).toBe('image/png');
    expect(detectImageMagicBytes(jpgHeader)).toBe('image/jpeg');
    expect(detectImageMagicBytes(fakeSvg)).toBeNull();
    expect(detectImageMagicBytes(fakeExe)).toBeNull();

    expect(() => resolveSafeUploadPath('../../etc/passwd')).toThrow();
    expect(() => resolveSafeUploadPath('..\\secret.txt')).toThrow();
    expect(() => resolveSafeUploadPath('shell.php')).toThrow();
    expect(resolveSafeUploadPath('a1b2c3_thumb.webp')).toContain('a1b2c3_thumb.webp');
  });

  it('neutralizes CSV formula injection payloads', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe(`"'=CMD(""calc"")"`);
    expect(escapeCsvCell('+1+2')).toBe(`"'+1+2"`);
    expect(escapeCsvCell('عصائر الأمير')).toBe(`"عصائر الأمير"`);
  });

  it('evaluates store open/closed status cleanly', () => {
    expect(evaluateStoreOpenStatus({ force_closed: true, is_24_hours: true }).isOpen).toBe(false);
    expect(evaluateStoreOpenStatus({ force_closed: false, is_24_hours: true }).isOpen).toBe(true);
  });
});
