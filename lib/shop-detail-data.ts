import "server-only";
import { and, asc, count, desc, eq, gte, lt, max, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { AUDIT_ACTIONS, type AuditAction } from "./audit";
import { addDays, daysBetween, startOf, type DateRange } from "./date-range";
import { db } from "./db";
import { auditLog, catalogItem, sale, session, shop, shopNote, staff, user, type BusinessType, type ShopStatus, type StaffRole, type StaffStatus } from "./db/schema";

export type ShopDetail = {
  id: string;
  name: string;
  businessType: BusinessType;
  status: ShopStatus;
  phone: string | null;
  address: string | null;
  trialEndsAt: string | null;
  createdAt: string;
  createdByName: string | null;
  owner: { id: string; name: string; email: string; banned: boolean; mustChangePassword: boolean; createdAt: string };
  devices: { id: string; userAgent: string | null; ip: string | null; lastSeen: string; expiresAt: string }[];
  staff: { id: string; name: string; role: StaffRole; status: StaffStatus; lastLoginAt: string | null; createdAt: string }[];
  notes: { id: string; authorName: string; body: string; createdAt: string }[];
  history: { id: string; action: AuditAction | string; label: string; actorName: string; detail: Record<string, string | number | null> | null; createdAt: string }[];
  /** All of this owner's shops (main first), this one included. */
  family: { id: string; name: string; status: ShopStatus; main: boolean }[];
  products: number;
  services: number;
  lastSaleAt: string | null;
  /** Whole days since the last order; null if the shop never sold anything. */
  idleDays: number | null;
};

const iso = (d: Date | null) => (d ? d.toISOString() : null);

/** Everything the admin shop page shows except the date-ranged usage. Null if no such shop. */
export async function getShopDetail(id: string): Promise<ShopDetail | null> {
  const owner = alias(user, "owner");
  const creator = alias(user, "creator");
  const [row] = await db
    .select({
      shop,
      owner: { id: owner.id, name: owner.name, email: owner.email, banned: owner.banned, mustChangePassword: owner.mustChangePassword, createdAt: owner.createdAt },
      createdByName: creator.name,
    })
    .from(shop)
    .innerJoin(owner, eq(shop.ownerId, owner.id))
    .leftJoin(creator, eq(shop.createdBy, creator.id))
    .where(eq(shop.id, id));
  if (!row) return null;

  const now = new Date();
  const [devices, staffRows, notes, history, kinds, last, family] = await Promise.all([
    db
      .select({ id: session.id, userAgent: session.userAgent, ip: session.ipAddress, lastSeen: session.updatedAt, expiresAt: session.expiresAt })
      .from(session)
      .where(and(eq(session.userId, row.owner.id), gte(session.expiresAt, now)))
      .orderBy(desc(session.updatedAt))
      .limit(5),
    db
      .select({ id: staff.id, name: staff.name, role: staff.role, status: staff.status, lastLoginAt: staff.lastLoginAt, createdAt: staff.createdAt })
      .from(staff)
      .where(eq(staff.shopId, id))
      .orderBy(staff.createdAt),
    db.select().from(shopNote).where(eq(shopNote.shopId, id)).orderBy(desc(shopNote.createdAt)).limit(50),
    db.select().from(auditLog).where(eq(auditLog.shopId, id)).orderBy(desc(auditLog.createdAt)).limit(40),
    db.select({ kind: catalogItem.kind, n: count() }).from(catalogItem).where(eq(catalogItem.shopId, id)).groupBy(catalogItem.kind),
    db.select({ at: max(sale.createdAt) }).from(sale).where(eq(sale.shopId, id)),
    db
      .select({ id: shop.id, name: shop.name, status: shop.status, parentId: shop.parentId })
      .from(shop)
      .where(eq(shop.ownerId, row.owner.id))
      .orderBy(sql`${shop.parentId} is not null`, asc(shop.createdAt)),
  ]);

  const s = row.shop;
  return {
    id: s.id,
    name: s.name,
    businessType: s.businessType,
    status: s.status,
    phone: s.phone,
    address: s.address,
    trialEndsAt: iso(s.trialEndsAt),
    createdAt: s.createdAt.toISOString(),
    createdByName: row.createdByName,
    owner: { ...row.owner, banned: !!row.owner.banned, createdAt: row.owner.createdAt.toISOString() },
    family: family.map((f) => ({ id: f.id, name: f.name, status: f.status, main: !f.parentId })),
    devices: devices.map((d) => ({ ...d, lastSeen: d.lastSeen.toISOString(), expiresAt: d.expiresAt.toISOString() })),
    staff: staffRows.map((r) => ({ ...r, lastLoginAt: iso(r.lastLoginAt), createdAt: r.createdAt.toISOString() })),
    notes: notes.map((n) => ({ id: n.id, authorName: n.authorName, body: n.body, createdAt: n.createdAt.toISOString() })),
    history: history.map((h) => ({
      id: h.id,
      action: h.action,
      label: AUDIT_ACTIONS[h.action as AuditAction] ?? h.action,
      actorName: h.actorName,
      detail: h.detail ?? null,
      createdAt: h.createdAt.toISOString(),
    })),
    products: kinds.find((k) => k.kind === "product")?.n ?? 0,
    services: kinds.find((k) => k.kind === "service")?.n ?? 0,
    lastSaleAt: iso(last[0]?.at ?? null),
    idleDays: last[0]?.at ? Math.floor((now.getTime() - last[0].at.getTime()) / 86_400_000) : null,
  };
}

export type UsageBucket = { key: string; from: string; to: string; count: number; total: number };
export type ShopUsage = {
  orders: number;
  revenue: number;
  avgOrder: number;
  ordersPrev: number;
  revenuePrev: number;
  granularity: "day" | "week";
  /** count = orders in the bucket, total = revenue in the bucket. */
  buckets: UsageBucket[];
};

/** Orders and revenue for one shop over a range, with the range before it for comparison. */
export async function getShopUsage(id: string, range: DateRange): Promise<ShopUsage> {
  const len = daysBetween(range.from, range.to);
  const prevFrom = addDays(range.from, -len);
  const rows = await db
    .select({ total: sale.total, at: sale.createdAt })
    .from(sale)
    .where(and(eq(sale.shopId, id), gte(sale.createdAt, startOf(prevFrom)), lt(sale.createdAt, startOf(addDays(range.to, 1)))));

  const start = startOf(range.from).getTime();
  const cur = rows.filter((r) => r.at.getTime() >= start);
  const prev = rows.filter((r) => r.at.getTime() < start);

  const granularity = len > 45 ? "week" : "day";
  const step = granularity === "week" ? 7 : 1;
  const buckets: UsageBucket[] = [];
  for (let d = range.from; d <= range.to; d = addDays(d, step)) {
    const end = addDays(d, step - 1) > range.to ? range.to : addDays(d, step - 1);
    const a = startOf(d).getTime();
    const b = startOf(addDays(end, 1)).getTime();
    const inB = cur.filter((r) => r.at.getTime() >= a && r.at.getTime() < b);
    buckets.push({ key: d, from: d, to: end, count: inB.length, total: inB.reduce((t, r) => t + r.total, 0) });
  }

  const revenue = cur.reduce((t, r) => t + r.total, 0);
  return {
    orders: cur.length,
    revenue,
    avgOrder: cur.length ? Math.round(revenue / cur.length) : 0,
    ordersPrev: prev.length,
    revenuePrev: prev.reduce((t, r) => t + r.total, 0),
    granularity,
    buckets,
  };
}
