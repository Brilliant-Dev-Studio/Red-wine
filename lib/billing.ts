import "server-only";
import { and, asc, desc, eq, gte, sql } from "drizzle-orm";
import { db } from "./db";
import { billingPayment, shop, user, type ShopStatus } from "./db/schema";
import { getPackagePrices } from "./package-price";
import { standardMonthly } from "./pricing";
/** Paid-until this close (days) counts as "due soon". */
export const DUE_SOON_DAYS = 7;
const DAY = 86_400_000;

/** Add whole calendar months (clamped: 31 Jan + 1 month = 28/29 Feb). */
export function addMonths(d: Date, months: number) {
  const out = new Date(d);
  const day = out.getUTCDate();
  out.setUTCDate(1);
  out.setUTCMonth(out.getUTCMonth() + months);
  const last = new Date(Date.UTC(out.getUTCFullYear(), out.getUTCMonth() + 1, 0)).getUTCDate();
  out.setUTCDate(Math.min(day, last));
  return out;
}

export type DueState = "none" | "overdue" | "soon" | "ok";

/** Where an active shop stands: never paid, overdue, due within a week, or fine. */
export function dueState(paidUntil: Date | null, now = new Date()): { state: DueState; days: number | null } {
  if (!paidUntil) return { state: "none", days: null };
  const days = Math.ceil((paidUntil.getTime() - now.getTime()) / DAY);
  if (days < 0) return { state: "overdue", days: -days };
  if (days <= DUE_SOON_DAYS) return { state: "soon", days };
  return { state: "ok", days };
}

export type PaymentRow = {
  id: string;
  shopId: string | null;
  shopName: string;
  plan: string;
  months: number;
  amount: number;
  method: string;
  reference: string | null;
  note: string | null;
  periodFrom: string;
  periodTo: string;
  recordedByName: string;
  createdAt: string;
};

const toRow = (r: typeof billingPayment.$inferSelect): PaymentRow => ({
  id: r.id,
  shopId: r.shopId,
  shopName: r.shopName,
  plan: r.plan,
  months: r.months,
  amount: r.amount,
  method: r.method,
  reference: r.reference,
  note: r.note,
  periodFrom: r.periodFrom.toISOString(),
  periodTo: r.periodTo.toISOString(),
  recordedByName: r.recordedByName,
  createdAt: r.createdAt.toISOString(),
});

/** One shop's payments, newest first. */
export async function shopPayments(shopId: string, limit = 24) {
  const rows = await db.select().from(billingPayment).where(eq(billingPayment.shopId, shopId)).orderBy(desc(billingPayment.createdAt)).limit(limit);
  return rows.map(toRow);
}

export type DueShop = {
  id: string;
  name: string;
  status: ShopStatus;
  /** Kyat per month at the standard period (an estimate: shops may pay for 3, 6 or 12 months). */
  price: number;
  paidUntil: string | null;
  trialEndsAt: string | null;
  state: DueState | "demo";
  days: number | null;
};

/** Start of this month in Yangon time (UTC+6:30), as a UTC instant. */
function monthStartYangon(now = new Date()) {
  const off = 6.5 * 3600_000;
  const y = new Date(now.getTime() + off);
  return new Date(Date.UTC(y.getUTCFullYear(), y.getUTCMonth(), 1) - off);
}

/**
 * The billing page: who needs to pay (active shops never paid, overdue or due
 * within a week, plus demos ending within a week), this month's takings and
 * the latest payments.
 */
export async function getBilling() {
  const now = new Date();
  const monthStart = monthStartYangon(now);
  const [shops, [month], recent, prices] = await Promise.all([
    db
      .select({ id: shop.id, name: shop.name, status: shop.status, paidUntil: shop.paidUntil, trialEndsAt: shop.trialEndsAt, ownerEmail: user.email, parentId: shop.parentId })
      .from(shop)
      .innerJoin(user, eq(shop.ownerId, user.id))
      .orderBy(asc(shop.paidUntil)),
    db
      .select({ total: sql<number>`coalesce(sum(${billingPayment.amount}), 0)::int`, n: sql<number>`count(distinct ${billingPayment.shopId})::int` })
      .from(billingPayment)
      .where(gte(billingPayment.createdAt, monthStart)),
    db.select().from(billingPayment).orderBy(desc(billingPayment.createdAt)).limit(30),
    getPackagePrices(),
  ]);
  const price = standardMonthly(prices);

  const due: DueShop[] = [];
  let active = 0;
  for (const s of shops) {
    if (s.status === "suspended") continue;
    const base = { id: s.id, name: s.name, status: s.status, price, paidUntil: s.paidUntil?.toISOString() ?? null, trialEndsAt: s.trialEndsAt?.toISOString() ?? null };
    if (s.status === "demo") {
      const left = s.trialEndsAt ? Math.ceil((s.trialEndsAt.getTime() - now.getTime()) / DAY) : null;
      if (left !== null && left <= DUE_SOON_DAYS) due.push({ ...base, state: "demo", days: left });
      continue;
    }
    active++;
    const d = dueState(s.paidUntil, now);
    if (d.state !== "ok") due.push({ ...base, state: d.state, days: d.days });
  }
  const order: Record<DueShop["state"], number> = { overdue: 0, none: 1, soon: 2, demo: 3, ok: 4 };
  due.sort((a, b) => order[a.state] - order[b.state] || (a.state === "overdue" ? (b.days ?? 0) - (a.days ?? 0) : (a.days ?? 0) - (b.days ?? 0)));

  return {
    due,
    active,
    month: { total: month?.total ?? 0, shops: month?.n ?? 0 },
    counts: {
      overdue: due.filter((d) => d.state === "overdue").length,
      none: due.filter((d) => d.state === "none").length,
      soon: due.filter((d) => d.state === "soon").length,
    },
    recent: recent.map(toRow),
    /** Every shop, for "find a shop" (take a payment or send an invoice to anyone). */
    all: shops
      .map((s) => ({ id: s.id, name: s.name, status: s.status, ownerEmail: s.ownerEmail, price, paidUntil: s.paidUntil?.toISOString() ?? null, branch: !!s.parentId }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
}

/** The latest payment of a shop (the only one that can be undone). */
export async function lastPayment(shopId: string) {
  const [row] = await db.select().from(billingPayment).where(and(eq(billingPayment.shopId, shopId))).orderBy(desc(billingPayment.createdAt)).limit(1);
  return row ?? null;
}
