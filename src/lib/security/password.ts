import crypto from 'crypto';
import zxcvbn from 'zxcvbn';

const SCRYPT_KEYLEN = 64;
const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

function scryptDerive(
  password: string,
  salt: string,
  keylen: number,
  options: crypto.ScryptOptions
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, keylen, options, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

// TODO(security): Consider integrating leaked-password detection (e.g. HIBP k-anonymity API)
// and MFA/OAuth2 providers for admin accounts in production deployments.

export interface PasswordValidationResult {
  valid: boolean;
  reason?: string;
  score: number;
}

export function validatePasswordStrength(
  password: string,
  userInputs: string[] = []
): PasswordValidationResult {
  if (typeof password !== 'string') {
    return { valid: false, reason: 'كلمة المرور غير صالحة.', score: 0 };
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return {
      valid: false,
      reason: `يجب أن تتكون كلمة المرور من ${MIN_PASSWORD_LENGTH} أحرف على الأقل (يُفضّل 12 حرفاً أو أكثر).`,
      score: 0,
    };
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return {
      valid: false,
      reason: `الحد الأقصى لطول كلمة المرور هو ${MAX_PASSWORD_LENGTH} حرفاً.`,
      score: 0,
    };
  }

  const analysis = zxcvbn(password, userInputs.filter(Boolean));
  if (analysis.score < 2) {
    return {
      valid: false,
      reason: 'كلمة المرور ضعيفة جداً وسهلة التخمين. يرجى اختيار عبارة مرور أطول وأكثر تنوعاً.',
      score: analysis.score,
    };
  }

  return { valid: true, score: analysis.score };
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = await scryptDerive(password, salt, SCRYPT_KEYLEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  });
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt}$${derivedKey.toString('hex')}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') {
    return false;
  }
  const n = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const salt = parts[4];
  const expectedHex = parts[5];
  if (!salt || !expectedHex || !Number.isFinite(n) || !Number.isFinite(r) || !Number.isFinite(p)) {
    return false;
  }

  const derivedKey = await scryptDerive(password, salt, SCRYPT_KEYLEN, {
    N: n,
    r,
    p,
  });

  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (derivedKey.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(derivedKey, expectedBuf);
}
