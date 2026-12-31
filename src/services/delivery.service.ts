import { isDatabaseUnavailableError, query } from '@/lib/db/pool';
import { getFallbackDeliveryZones } from '@/lib/catalog/fallback';
import { recordAuditLog } from './audit.service';

export interface DeliveryZone {
  id: string;
  name: string;
  fee: number;
  minimum_order: number;
  estimated_minutes: number;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

function mapZone(row: Record<string, unknown>): DeliveryZone {
  return {
    id: String(row.id),
    name: String(row.name),
    fee: Number(row.fee),
    minimum_order: Number(row.minimum_order),
    estimated_minutes: Number(row.estimated_minutes),
    is_active: Boolean(row.is_active),
    sort_order: Number(row.sort_order),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export async function listDeliveryZones(activeOnly = false): Promise<DeliveryZone[]> {
  try {
    const sql = activeOnly
      ? `SELECT * FROM delivery_zones WHERE is_active = TRUE ORDER BY sort_order ASC, name ASC`
      : `SELECT * FROM delivery_zones ORDER BY sort_order ASC, name ASC`;
    const res = await query(sql);
    return res.rows.map(mapZone);
  } catch (err) {
    if (activeOnly && isDatabaseUnavailableError(err)) {
      return getFallbackDeliveryZones();
    }
    throw err;
  }
}

export async function getDeliveryZoneById(id: string): Promise<DeliveryZone | null> {
  try {
    const res = await query(`SELECT * FROM delivery_zones WHERE id = $1`, [id]);
    return res.rows[0] ? mapZone(res.rows[0]) : null;
  } catch (err) {
    if (isDatabaseUnavailableError(err)) {
      return getFallbackDeliveryZones().find((z) => z.id === id) ?? null;
    }
    throw err;
  }
}

export async function createDeliveryZone(
  data: {
    name: string;
    fee: number;
    minimum_order: number;
    estimated_minutes: number;
    is_active: boolean;
    sort_order: number;
  },
  actor: { id: string; email: string }
): Promise<DeliveryZone> {
  const res = await query(
    `INSERT INTO delivery_zones (name, fee, minimum_order, estimated_minutes, is_active, sort_order)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [data.name, data.fee, data.minimum_order, data.estimated_minutes, data.is_active, data.sort_order]
  );
  const created = mapZone(res.rows[0]!);
  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: 'delivery_zone.create',
    entityType: 'delivery_zones',
    entityId: created.id,
    afterData: created,
  });
  return created;
}

export async function updateDeliveryZone(
  id: string,
  data: Partial<{
    name: string;
    fee: number;
    minimum_order: number;
    estimated_minutes: number;
    is_active: boolean;
    sort_order: number;
  }>,
  actor: { id: string; email: string }
): Promise<DeliveryZone> {
  const before = await getDeliveryZoneById(id);
  if (!before) {
    throw new Error('منطقة التوصيل غير موجودة.');
  }

  const res = await query(
    `UPDATE delivery_zones
     SET name = $1, fee = $2, minimum_order = $3, estimated_minutes = $4, is_active = $5, sort_order = $6
     WHERE id = $7
     RETURNING *`,
    [
      data.name ?? before.name,
      data.fee ?? before.fee,
      data.minimum_order ?? before.minimum_order,
      data.estimated_minutes ?? before.estimated_minutes,
      data.is_active ?? before.is_active,
      data.sort_order ?? before.sort_order,
      id,
    ]
  );
  const updated = mapZone(res.rows[0]!);

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: 'delivery_zone.update',
    entityType: 'delivery_zones',
    entityId: id,
    beforeData: before,
    afterData: updated,
  });

  return updated;
}

export async function deleteDeliveryZone(
  id: string,
  actor: { id: string; email: string }
): Promise<void> {
  const before = await getDeliveryZoneById(id);
  if (!before) {
    throw new Error('منطقة التوصيل غير موجودة.');
  }
  await query(`DELETE FROM delivery_zones WHERE id = $1`, [id]);

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: 'delivery_zone.delete',
    entityType: 'delivery_zones',
    entityId: id,
    beforeData: before,
  });
}
