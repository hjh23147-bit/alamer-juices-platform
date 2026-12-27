import fs from 'fs/promises';
import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db/pool';
import { resolveSafeUploadPath } from '@/lib/storage/media';
import { uuidSchema } from '@/lib/validation/schemas';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return new NextResponse('Not Found', { status: 404 });
    }

    const variant = request.nextUrl.searchParams.get('variant');
    const res = await query<{
      storage_provider: string;
      storage_key: string;
      thumb_storage_key: string | null;
      mime_type: string;
    }>(
      `SELECT storage_provider, storage_key, thumb_storage_key, mime_type
       FROM media_assets WHERE id = $1`,
      [parsedId.data]
    );

    const asset = res.rows[0];
    if (!asset) {
      return new NextResponse('Not Found', { status: 404 });
    }

    const key = variant === 'thumb' && asset.thumb_storage_key ? asset.thumb_storage_key : asset.storage_key;

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
    if (asset.storage_provider === 'supabase' && supabaseUrl) {
      const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'media';
      const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      const upstreamUrl = serviceKey
        ? `${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/${bucket}/${encodeURIComponent(key)}`
        : `${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/public/${bucket}/${encodeURIComponent(key)}`;
      const upstream = await fetch(
        upstreamUrl,
        serviceKey ? { headers: { Authorization: `Bearer ${serviceKey}` } } : undefined
      );
      if (!upstream.ok) {
        return new NextResponse('Not Found', { status: 404 });
      }
      const data = await upstream.arrayBuffer();
      return new NextResponse(data, {
        status: 200,
        headers: {
          'Content-Type': asset.mime_type,
          'Content-Disposition': `attachment; filename="${key}"`,
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      });
    }

    const filePath = resolveSafeUploadPath(key);
    const buffer = await fs.readFile(filePath);

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': asset.mime_type,
        'Content-Disposition': `attachment; filename="${key}"`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch {
    return new NextResponse('Not Found', { status: 404 });
  }
}
