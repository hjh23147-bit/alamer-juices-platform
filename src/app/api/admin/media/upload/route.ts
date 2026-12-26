import { NextRequest } from 'next/server';
import { jsonNoStore } from '@/lib/security/headers';
import { handleApiError } from '@/lib/security/api-helpers';
import { hasPermission } from '@/lib/security/rbac';
import { requireAdminAuth } from '@/lib/security/session';
import { processAndStoreImage } from '@/lib/storage/media';
import { recordAuditLog } from '@/services/audit.service';

export async function POST(request: NextRequest) {
  const auth = await requireAdminAuth(request);
  if ('error' in auth) return jsonNoStore({ error: auth.error }, { status: auth.status });

  const canUpload =
    hasPermission(auth.user.role, 'catalog.write') ||
    hasPermission(auth.user.role, 'settings.write') ||
    hasPermission(auth.user.role, 'offers.write');

  if (!canUpload) {
    return jsonNoStore({ error: 'لا تملك صلاحية رفع الصور.' }, { status: 403 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const altText = String(formData.get('alt') ?? '');

    if (!(file instanceof File)) {
      return jsonNoStore({ error: 'يرجى اختيار ملف صورة للرفع.' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const result = await processAndStoreImage({
      buffer,
      originalFilename: file.name,
      claimedMimeType: file.type,
      altText,
      uploadedBy: auth.user.id,
    });

    await recordAuditLog({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      action: 'media.upload',
      entityType: 'media_assets',
      entityId: result.id,
      afterData: {
        url: result.url,
        sizeBytes: result.sizeBytes,
        width: result.width,
        height: result.height,
      },
    });

    return jsonNoStore({ media: result }, { status: 201 });
  } catch (err) {
    return handleApiError(err, 'تعذر معالجة وحفظ الصورة.');
  }
}
