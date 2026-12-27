import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import sharp from 'sharp';
import { query } from '@/lib/db/pool';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

// Magic bytes verification (never trust client filename or Content-Type alone!)
export function detectImageMagicBytes(buffer: Buffer): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export function getUploadRootDir(): string {
  const configured = process.env.UPLOAD_DIR || './data/uploads';
  return path.resolve(process.cwd(), configured);
}

export function resolveSafeUploadPath(storageKey: string): string {
  const root = getUploadRootDir();
  const safeBase = path.basename(storageKey);
  if (!safeBase || safeBase !== storageKey || !/^[a-zA-Z0-9_-]+\.(webp|png|jpg)$/.test(safeBase)) {
    throw new Error('اسم الملف غير صالح.');
  }
  const resolved = path.resolve(root, safeBase);
  if (!resolved.startsWith(root + path.sep)) {
    throw new Error('تم رفض المسار لأسباب أمنية.');
  }
  return resolved;
}

export interface UploadedImageResult {
  id: string;
  url: string;
  thumbUrl: string;
  width: number;
  height: number;
  mimeType: string;
  sizeBytes: number;
  altText: string;
}

// TODO(security): Integrate external antivirus/malware scanning in sandbox before storing uploads in high-risk production environments.
export async function processAndStoreImage(params: {
  buffer: Buffer;
  originalFilename: string;
  claimedMimeType: string;
  altText: string;
  uploadedBy: string;
}): Promise<UploadedImageResult> {
  if (params.buffer.length === 0) {
    throw new Error('الملف المرفوع فارغ.');
  }
  if (params.buffer.length > MAX_UPLOAD_BYTES) {
    throw new Error('حجم الصورة يتجاوز الحد الأقصى المسموح (5 ميجابايت).');
  }

  const detectedMime = detectImageMagicBytes(params.buffer);
  if (!detectedMime || !ALLOWED_MIME_TYPES.has(detectedMime)) {
    throw new Error('صيغة الملف غير مدعومة. يُسمح فقط بصور JPEG أو PNG أو WebP.');
  }

  // Re-encode with sharp to strip metadata/EXIF/payloads and optimize for web
  const mainPipeline = sharp(params.buffer, { failOnError: true })
    .rotate()
    .resize({ width: 1200, height: 1200, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 });

  const mainBuffer = await mainPipeline.toBuffer();
  const mainMeta = await sharp(mainBuffer).metadata();

  const thumbBuffer = await sharp(params.buffer, { failOnError: true })
    .rotate()
    .resize({ width: 420, height: 420, fit: 'cover' })
    .webp({ quality: 78 })
    .toBuffer();

  const fileId = crypto.randomUUID();
  const mainKey = `${fileId}.webp`;
  const thumbKey = `${fileId}_thumb.webp`;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  let storageProvider: 'local' | 'supabase' = 'local';

  if (supabaseUrl && supabaseServiceKey) {
    storageProvider = 'supabase';
    const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'media';
    const uploadToSupabase = async (key: string, data: Buffer) => {
      const resp = await fetch(`${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/${bucket}/${key}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${supabaseServiceKey}`,
          'Content-Type': 'image/webp',
          'x-upsert': 'true',
        },
        body: new Uint8Array(data),
      });
      if (!resp.ok) {
        throw new Error('تعذر رفع الصورة إلى خدمة التخزين السحابي.');
      }
    };
    await uploadToSupabase(mainKey, mainBuffer);
    await uploadToSupabase(thumbKey, thumbBuffer);
  } else {
    const uploadDir = getUploadRootDir();
    await fs.mkdir(uploadDir, { recursive: true, mode: 0o750 });
    const mainPath = resolveSafeUploadPath(mainKey);
    const thumbPath = resolveSafeUploadPath(thumbKey);
    await fs.writeFile(mainPath, mainBuffer, { mode: 0o640 });
    await fs.writeFile(thumbPath, thumbBuffer, { mode: 0o640 });
  }

  const safeOriginalName = path.basename(params.originalFilename || 'image.webp').slice(0, 120);

  const inserted = await query<{ id: string }>(
    `INSERT INTO media_assets (
       storage_provider, storage_key, thumb_storage_key,
       original_filename, mime_type, size_bytes, width, height, alt_text, uploaded_by
     )
     VALUES ($1, $2, $3, $4, 'image/webp', $5, $6, $7, $8, $9)
     RETURNING id`,
    [
      storageProvider,
      mainKey,
      thumbKey,
      safeOriginalName,
      mainBuffer.length,
      mainMeta.width ?? null,
      mainMeta.height ?? null,
      params.altText.trim().slice(0, 200),
      params.uploadedBy,
    ]
  );

  const assetId = inserted.rows[0]!.id;
  return {
    id: assetId,
    url: `/api/media/${assetId}`,
    thumbUrl: `/api/media/${assetId}?variant=thumb`,
    width: mainMeta.width ?? 0,
    height: mainMeta.height ?? 0,
    mimeType: 'image/webp',
    sizeBytes: mainBuffer.length,
    altText: params.altText.trim().slice(0, 200),
  };
}
