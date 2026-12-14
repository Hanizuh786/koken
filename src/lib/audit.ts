import { db } from "./db";

// Every staff decision and every access to a protected record is written here. Failures are
// logged and swallowed: an audit write must never break a user action, but it must be visible.
export async function logAudit(input: {
  actorId?: string | null;
  actorRole?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  organizationId?: string | null;
  meta?: unknown;
  ip?: string | null;
}) {
  try {
    await db.auditLog.create({
      data: {
        actorId: input.actorId ?? null,
        actorRole: input.actorRole ?? null,
        action: input.action,
        entity: input.entity,
        entityId: input.entityId ?? null,
        organizationId: input.organizationId ?? null,
        meta: input.meta ? JSON.stringify(input.meta) : null,
        ip: input.ip ?? null,
      },
    });
  } catch (error) {
    console.error("[audit] write failed", error);
  }
}
