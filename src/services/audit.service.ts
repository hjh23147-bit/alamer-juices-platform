import { query } from '@/lib/db/pool';

export interface AuditLogInput {
  actorUserId?: string | null;
  actorEmail?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  beforeData?: unknown;
  afterData?: unknown;
}

export async function recordAuditLog(input: AuditLogInput): Promise<void> {
  try {
    await query(
      `INSERT INTO audit_logs (
         actor_user_id, actor_email, action, entity_type, entity_id, before_data, after_data
       ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb)`,
      [
        input.actorUserId ?? null,
        input.actorEmail ?? null,
        input.action,
        input.entityType,
        input.entityId ?? null,
        input.beforeData !== undefined ? JSON.stringify(input.beforeData) : null,
        input.afterData !== undefined ? JSON.stringify(input.afterData) : null,
      ]
    );
  } catch (err) {
    // Log sanitized diagnostic without leaking sensitive payload values
    console.error('Audit log insert failed for action:', input.action, err instanceof Error ? err.message : '');
  }
}

export interface AuditLogRow {
  id: string;
  actor_user_id: string | null;
  actor_email: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  before_data: Record<string, unknown> | null;
  after_data: Record<string, unknown> | null;
  created_at: string;
}

export async function listAuditLogs(params: {
  entityType?: string;
  limit?: number;
  offset?: number;
}): Promise<{ logs: AuditLogRow[]; total: number }> {
  const limit = Math.min(200, Math.max(1, params.limit ?? 50));
  const offset = Math.max(0, params.offset ?? 0);
  const values: unknown[] = [];
  const where: string[] = [];

  if (params.entityType) {
    values.push(params.entityType);
    where.push(`entity_type = $${values.length}`);
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

  const countRes = await query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM audit_logs ${whereSql}`,
    values
  );

  values.push(limit, offset);
  const rowsRes = await query<AuditLogRow>(
    `SELECT id, actor_user_id, actor_email, action, entity_type, entity_id, before_data, after_data, created_at
     FROM audit_logs
     ${whereSql}
     ORDER BY created_at DESC
     LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values
  );

  return {
    logs: rowsRes.rows,
    total: Number(countRes.rows[0]?.count ?? 0),
  };
}
