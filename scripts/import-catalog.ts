import fs from 'fs/promises';
import path from 'path';
import { Pool } from 'pg';
import { ALL_CATALOG_SHEETS } from '../data/catalog';
import { type ProductPricingMode, type SourceCatalogItem } from '../data/catalog/types';
import { escapeCsvCell } from '../src/lib/utils/arabic';

async function loadEnvFiles() {
  for (const filename of ['.env.local', '.env']) {
    const filePath = path.resolve(process.cwd(), filename);
    try {
      const content = await fs.readFile(filePath, 'utf8');
      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) continue;
        const eqIdx = line.indexOf('=');
        if (eqIdx === -1) continue;
        const key = line.slice(0, eqIdx).trim();
        const val = line.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
        if (!(key in process.env)) process.env[key] = val;
      }
    } catch {
      // ignore
    }
  }
}

function resolveItemPricing(item: SourceCatalogItem): {
  pricingMode: ProductPricingMode;
  basePrice: number | null;
} {
  if (item.pricing_mode === 'by_gram') {
    return { pricingMode: 'by_gram', basePrice: null };
  }
  if (item.pricing_mode === 'cashier_priced' || item.price === null || item.price <= 0) {
    return { pricingMode: 'cashier_priced', basePrice: null };
  }
  return { pricingMode: 'fixed', basePrice: item.price };
}

async function main() {
  await loadEnvFiles();
  const rawUrl =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL_NON_POOLING ||
    process.env.POSTGRES_URL;
  if (!rawUrl) {
    console.error('ERROR: DATABASE_URL is not set.');
    process.exit(1);
  }

  // 1. Strict pre-import integrity check: ZERO duplicate item codes across all 10 source sheets
  const seenCodes = new Map<string, string>();
  let totalItems = 0;
  let fixedCount = 0;
  let byGramCount = 0;
  let cashierPricedCount = 0;

  for (const sheet of ALL_CATALOG_SHEETS) {
    for (const item of sheet.items) {
      totalItems += 1;
      const codeKey = item.item_code.trim();
      if (seenCodes.has(codeKey)) {
        throw new Error(
          `Duplicate item_code "${codeKey}" detected in ${sheet.category.source_image} (already in ${seenCodes.get(codeKey)})`
        );
      }
      seenCodes.set(codeKey, sheet.category.source_image);
      const { pricingMode } = resolveItemPricing(item);
      if (pricingMode === 'by_gram') byGramCount += 1;
      else if (pricingMode === 'cashier_priced') cashierPricedCount += 1;
      else fixedCount += 1;
    }
  }

  console.log(
    `Pre-check passed: ${ALL_CATALOG_SHEETS.length} categories, ${totalItems} unique items — ALL ${totalItems} published (${fixedCount} fixed-price, ${byGramCount} by-gram, ${cashierPricedCount} cashier-priced).`
  );

  const isLocal =
    rawUrl.includes('127.0.0.1') ||
    rawUrl.includes('localhost') ||
    rawUrl.includes('sslmode=disable');

  let connectionString = rawUrl;
  if (!isLocal) {
    try {
      const parsed = new URL(rawUrl);
      parsed.searchParams.delete('sslmode');
      parsed.searchParams.delete('supa');
      connectionString = parsed.toString();
    } catch {
      // keep rawUrl
    }
  }

  const isSupabase = rawUrl.includes('.supabase.com') || rawUrl.includes('.supabase.co');

  const pool = new Pool({
    connectionString,
    ssl: isLocal ? false : { rejectUnauthorized: !isSupabase },
  });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Archive old placeholder seed categories that are NOT part of the official 10 POS categories
    const officialSlugs = ALL_CATALOG_SHEETS.map((s) => s.category.slug);
    await client.query(
      `UPDATE categories
       SET is_published = FALSE, is_archived = TRUE
       WHERE NOT (slug = ANY($1::text[]))
         AND slug IN ('fresh-juices', 'cocktails-blends', 'bottled-juices', 'boxes-deals', 'sandwiches', 'light-meals')`,
      [officialSlugs]
    );

    // Create import batch audit row
    const batchRes = await client.query<{ id: string }>(
      `INSERT INTO product_import_batches (
         source_name, source_directory, total_categories, total_items, published_items, review_items, notes
       )
       VALUES ($1, 'assets/catalog_source', $2, $3, $4, 0, $5)
       RETURNING id`,
      [
        'POS Catalog Complete 10-Sheet Publish (All 763 Items + By-Gram Cashier Settlement)',
        ALL_CATALOG_SHEETS.length,
        totalItems,
        totalItems,
        `إظهار جميع الأصناف الـ ${totalItems} من الصور العشر: ${fixedCount} بسعر ثابت، ${byGramCount} بالجرام (يُحتسب السعر عند الكاشير عند السداد)، و${cashierPricedCount} يُسعّر عند الكاشير.`,
      ]
    );
    const batchId = batchRes.rows[0]!.id;

    // Upsert all 10 official POS categories and ALL 763 items as published
    for (const sheet of ALL_CATALOG_SHEETS) {
      const cat = sheet.category;
      const catRes = await client.query<{ id: string }>(
        `INSERT INTO categories (name_ar, name_en, slug, description, source_image, sort_order, is_published, is_archived)
         VALUES ($1, $2, $3, $4, $5, $6, TRUE, FALSE)
         ON CONFLICT (slug) DO UPDATE
           SET name_ar = EXCLUDED.name_ar,
               name_en = EXCLUDED.name_en,
               description = EXCLUDED.description,
               source_image = EXCLUDED.source_image,
               sort_order = EXCLUDED.sort_order,
               is_published = TRUE,
               is_archived = FALSE
         RETURNING id`,
        [cat.name_ar, cat.name_en, cat.slug, cat.description, cat.source_image, cat.sort_order]
      );
      const categoryId = catRes.rows[0]!.id;

      for (let idx = 0; idx < sheet.items.length; idx++) {
        const item = sheet.items[idx]!;
        const { pricingMode, basePrice } = resolveItemPricing(item);
        const safeCodeSlug = item.item_code.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        const slug = `item-${safeCodeSlug}`;
        const featured = [
          '104', '106', '122', '140', '273', '727', '762', '764', '777', '793', '564', '1064',
        ].includes(item.item_code);

        const desc =
          pricingMode === 'by_gram'
            ? `قسم ${cat.name_ar} — رقم الصنف #${item.item_code} — يُباع بالجرام ويُحتسب السعر عند الكاشير عند السداد.`
            : pricingMode === 'cashier_priced'
            ? `قسم ${cat.name_ar} — رقم الصنف #${item.item_code} — يُحتسب السعر عند الكاشير عند السداد.`
            : `قسم ${cat.name_ar} — رقم الصنف الأصلي #${item.item_code}`;

        await client.query(
          `INSERT INTO products (
             category_id, item_code, name_ar, slug, description, base_price, pricing_mode, currency,
             image_urls, availability_status, publication_status, is_featured, sort_order,
             source_image, import_batch_id, needs_review, review_reason, raw_price_text
           )
           VALUES ($1,$2,$3,$4,$5,$6,$7,'YER','[]'::jsonb,'available','published',$8,$9,$10,$11,FALSE,$12,$13)
           ON CONFLICT (item_code) WHERE item_code IS NOT NULL DO UPDATE
             SET category_id = EXCLUDED.category_id,
                 name_ar = EXCLUDED.name_ar,
                 description = EXCLUDED.description,
                 base_price = EXCLUDED.base_price,
                 pricing_mode = EXCLUDED.pricing_mode,
                 publication_status = 'published',
                 availability_status = 'available',
                 is_featured = EXCLUDED.is_featured,
                 sort_order = EXCLUDED.sort_order,
                 source_image = EXCLUDED.source_image,
                 import_batch_id = EXCLUDED.import_batch_id,
                 needs_review = FALSE,
                 review_reason = EXCLUDED.review_reason,
                 raw_price_text = EXCLUDED.raw_price_text`,
          [
            categoryId,
            item.item_code,
            item.name_ar,
            slug,
            desc,
            basePrice,
            pricingMode,
            featured,
            idx + 1,
            cat.source_image,
            batchId,
            item.review_reason ?? null,
            item.raw_price_text ?? (item.price !== null ? String(item.price) : null),
          ]
        );
      }
    }

    await client.query('COMMIT');
    console.log(`Database import committed successfully (batch ${batchId}).`);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
    await pool.end();
  }

  // 2. Regenerate CATALOG_REVIEW.csv (UTF-8 BOM)
  const csvHeaders = [
    'item_code',
    'name_ar',
    'pricing_mode',
    'price',
    'raw_price_text',
    'category_ar',
    'category_slug',
    'source_image',
    'publication_status',
    'notes',
  ];
  const csvRows: string[] = [csvHeaders.map(escapeCsvCell).join(',')];

  for (const sheet of ALL_CATALOG_SHEETS) {
    for (const item of sheet.items) {
      const { pricingMode, basePrice } = resolveItemPricing(item);
      csvRows.push(
        [
          item.item_code,
          item.name_ar,
          pricingMode,
          basePrice === null ? 'يُحتسب عند الكاشير' : basePrice,
          item.raw_price_text ?? (item.price === null ? '' : String(item.price)),
          sheet.category.name_ar,
          sheet.category.slug,
          sheet.category.source_image,
          'published',
          item.review_reason ?? '',
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
  }
  await fs.writeFile(
    path.resolve(process.cwd(), 'CATALOG_REVIEW.csv'),
    `\uFEFF${csvRows.join('\r\n')}\r\n`,
    'utf8'
  );

  // 3. Regenerate CATALOG_IMPORT_REPORT.md
  const summaryTableRows: string[] = [];
  for (const sheet of ALL_CATALOG_SHEETS) {
    let sFixed = 0;
    let sGram = 0;
    let sCashier = 0;
    for (const item of sheet.items) {
      const { pricingMode } = resolveItemPricing(item);
      if (pricingMode === 'by_gram') sGram += 1;
      else if (pricingMode === 'cashier_priced') sCashier += 1;
      else sFixed += 1;
    }
    summaryTableRows.push(
      `| ${sheet.category.sort_order} | ${sheet.category.name_ar} | \`${sheet.category.source_image}\` | ${sheet.items.length} | ${sFixed} | ${sGram} | ${sCashier} |`
    );
  }

  const mdLines: string[] = [
    '# تقرير استيراد كتالوج متجر عصائر الأمير (`CATALOG_IMPORT_REPORT.md`)',
    '',
    `**تاريخ التحديث:** ${new Date().toISOString().slice(0, 10)}  `,
    '**المصدر الرسمي:** الصور العشر المحفوظة في `assets/catalog_source/`  ',
    `**إجمالي الأقسام المنشورة:** ${ALL_CATALOG_SHEETS.length} أقسام  `,
    `**إجمالي الأصناف المستوردة والمنشورة:** ${totalItems} صنفاً (100% منشورة، 0 تكرار في أرقام الأصناف)  `,
    `**أصناف بسعر ثابت:** ${fixedCount} صنفاً  `,
    `**أصناف بالجرام (يحدد العميل الوزن بالجرام ويحتسب الكاشير السعر عند السداد):** ${byGramCount} صنفاً  `,
    `**أصناف يُحتسب سعرها عند الكاشير عند السداد:** ${cashierPricedCount} أصناف`,
    '',
    '> **قاعدة التسعير المعتمدة من صاحب المتجر:** جميع الأصناف الـ 763 منشورة وظاهرة في المتجر؛ الأصناف التي تُباع بالوزن/الجرام في قسم «فواكة بالكيلو» (36 صنفاً) تتيح للعميل تحديد الوزن بالجرام فقط بينما يُحتسب السعر النهائي عند الكاشير عند السداد دون تخمين أي سعر.',
    '',
    '---',
    '',
    '## 1. ملخص الأقسام العشرة وصورها المصدرية',
    '',
    '| # | القسم | الصورة المصدرية | الإجمالي | سعر ثابت | بالجرام (تسعير كاشير) | تسعير كاشير |',
    '|---|---|---|---:|---:|---:|---:|',
    ...summaryTableRows,
    '',
    '---',
    '',
    '## 2. القائمة الكاملة لجميع الأصناف المستوردة حسب القسم',
    '',
  ];

  for (const sheet of ALL_CATALOG_SHEETS) {
    mdLines.push(`### ${sheet.category.sort_order}. ${sheet.category.name_ar} (\`${sheet.category.source_image}\`)`);
    mdLines.push('');
    mdLines.push('| رقم الصنف | اسم الصنف | نظام التسعير / السعر | الحالة |');
    mdLines.push('|---|---|---|---|');
    for (const item of sheet.items) {
      const { pricingMode, basePrice } = resolveItemPricing(item);
      const priceLabel =
        pricingMode === 'by_gram'
          ? 'بالجرام — يُحتسب عند الكاشير عند السداد'
          : pricingMode === 'cashier_priced'
          ? 'يُحتسب عند الكاشير عند السداد'
          : `${basePrice} YER`;
      mdLines.push(`| \`${item.item_code}\` | ${item.name_ar} | ${priceLabel} | ✅ منشور |`);
    }
    mdLines.push('');
  }

  await fs.writeFile(
    path.resolve(process.cwd(), 'CATALOG_IMPORT_REPORT.md'),
    mdLines.join('\n'),
    'utf8'
  );

  console.log('Generated updated CATALOG_IMPORT_REPORT.md and CATALOG_REVIEW.csv successfully.');
}

main().catch((err) => {
  console.error('Catalog import failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
