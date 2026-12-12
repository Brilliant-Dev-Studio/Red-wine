import "server-only";
import { isPanelRole, PANEL_ROLES } from "./admin-roles";
import { and, desc, eq, isNull, lt, or, type SQL, inArray, notInArray } from "drizzle-orm";
import { AUDIT_ACTIONS, type AuditAction } from "./audit";
import { db } from "./db";
import { auditLog, shop, user } from "./db/schema";

export type ActivityWho = "admin" | "shop" | "all";
export const ACTIVITY_PAGE = 50;

export type ActivityEntry = {
  id: string;
  action: string;
  label: string;
  detail: Record<string, string | number | null> | null;
  actorName: string;
  /** The actor was a platform admin (by role now; removed users count as shop side). */
  byAdmin: boolean;
  shopId: string | null;
  shopName: string | null;
  createdAt: string;
};

/**
 * The platform-wide audit trail, newest first, a page at a time (`before` is
 * the createdAt of the last entry already shown). `who` splits what Orange POS
 * admins did from what shop owners and staff did.
 */
export async function listActivity(who: ActivityWho, before: Date | null) {
  const isAdmin = inArray(user.role, [...PANEL_ROLES]);
  const filters: SQL[] = [];
  if (who === "admin") filters.push(isAdmin);
  if (who === "shop") filters.push(or(isNull(user.role), notInArray(user.role, [...PANEL_ROLES]))!);
  if (before) filters.push(lt(auditLog.createdAt, before));

  const rows = await db
    .select({
      id: auditLog.id,
      action: auditLog.action,
      detail: auditLog.detail,
      actorName: auditLog.actorName,
      role: user.role,
      shopId: auditLog.shopId,
      shopName: shop.name,
      createdAt: auditLog.createdAt,
    })
    .from(auditLog)
    .leftJoin(user, eq(user.id, auditLog.actorId))
    .leftJoin(shop, eq(shop.id, auditLog.shopId))
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(auditLog.createdAt))
    .limit(ACTIVITY_PAGE + 1);

  const more = rows.length > ACTIVITY_PAGE;
  const entries: ActivityEntry[] = rows.slice(0, ACTIVITY_PAGE).map((r) => ({
    id: r.id,
    action: r.action,
    label: AUDIT_ACTIONS[r.action as AuditAction] ?? r.action,
    detail: r.detail ?? null,
    actorName: r.actorName,
    byAdmin: isPanelRole(r.role),
    shopId: r.shopName ? r.shopId : null,
    shopName: r.shopName ?? null,
    createdAt: r.createdAt.toISOString(),
  }));
  return { entries, next: more ? entries[entries.length - 1].createdAt : null };
}
