import "server-only";
import { desc, eq, sql } from "drizzle-orm";
import { addDays, daysBetween, previousRange, startOf, type DateRange } from "./date-range";
import { db } from "./db";
import { BUSINESS_TYPES, sale, shop, user, type BusinessType, type ShopStatus } from "./db/schema";
import { getPackagePrices } from "./package-price";
import { standardMonthly } from "./pricing";
import { healthOf } from "./shop-labels";

export type ShopRow = {
  id: string;
  name: string;
  businessType: BusinessType;
  status: ShopStatus;
  trialEndsAt: string | null;
  phone: string | null;
  createdAt: string;
  ownerName: string;
  ownerEmail: string;
  /** Newest sale, ISO, or null if the shop never sold. */
  lastSaleAt: string | null;
  /** Sales in the last 7 days. */
  sales7: number;
  /** Main shop's name when this one is a branch (ဆိုင်ခွဲ). */
  branchOf: string | null;
};

/** Every shop with its owner, newest first. Dates as ISO strings for the client. */
export async function listShops(): Promise<ShopRow[]> {
  const rows = await db
    .select({
      id: shop.id,
      name: shop.name,
      businessType: shop.businessType,
      status: shop.status,
      trialEndsAt: shop.trialEndsAt,
      phone: shop.phone,
      createdAt: shop.createdAt,
      ownerName: user.name,
      ownerEmail: user.email,
      // Written out in full: drizzle may leave the outer column unqualified, which would bind to p.
      branchOf: sql<string | null>`(select p.name from shop p where p.id = "shop"."parent_id")`,
      // sale_shop_created_idx makes both of these index lookups.
      lastSaleAt: sql<Date | null>`(select max(${sale.createdAt}) from ${sale} where ${sale.shopId} = ${shop.id})`.mapWith((v) => (v ? new Date(v) : null)),
      sales7: sql<number>`(select count(*) from ${sale} where ${sale.shopId} = ${shop.id} and ${sale.createdAt} > now() - interval '7 days')`.mapWith(Number),
    })
    .from(shop)
    .innerJoin(user, eq(shop.ownerId, user.id))
    .orderBy(desc(shop.createdAt));

  return rows.map((r) => ({
    ...r,
    trialEndsAt: r.trialEndsAt ? r.trialEndsAt.toISOString() : null,
    createdAt: r.createdAt.toISOString(),
    lastSaleAt: r.lastSaleAt ? r.lastSaleAt.toISOString() : null,
  }));
}

/* ---------------------------------------------------------------------------
   Admin dashboard for a date range. Shop counts are small, so this reads every
   shop once and does the maths here; move it to SQL when shops reach the
   thousands.
   ------------------------------------------------------------------------- */


export type Bucket = { key: string; from: string; to: string; count: number; total: number };
export type AttentionItem = { id: string; name: string; ownerEmail: string; daysLeft: number | null; kind: "ending" | "expired" | "suspended" | "idle" };

export type Dashboard = {
  range: DateRange;
  granularity: "day" | "week";
  newShops: number;
  newShopsPrev: number;
  active: number;
  demo: number;
  suspended: number;
  total: number;
  /** Monthly recurring revenue from shops that are active now. */
  mrr: number;
  /** Demo → active conversion among shops created in the range. */
  converted: number;
  buckets: Bucket[];
  /** Monthly revenue from active main shops vs branches. */
  mrrByKind: { key: "main" | "branch"; mrr: number; shops: number }[];
  typeInRange: { key: BusinessType; count: number }[];
  attention: AttentionItem[];
};

export async function getDashboard(range: DateRange): Promise<Dashboard> {
  const [rows, prices] = await Promise.all([listShops(), getPackagePrices()]);
  const monthly = standardMonthly(prices);
  const now = Date.now();
  const inWindow = (iso: string, from: string, to: string) => {
    const t = Date.parse(iso);
    return t >= startOf(from).getTime() && t < startOf(addDays(to, 1)).getTime();
  };

  const inRange = rows.filter((r) => inWindow(r.createdAt, range.from, range.to));
  const prev = previousRange(range);
  const newShopsPrev = rows.filter((r) => inWindow(r.createdAt, prev.from, prev.to)).length;

  // Buckets: one per day up to ~6 weeks, else one per week.
  const days = daysBetween(range.from, range.to);
  const granularity = days > 45 ? "week" : "day";
  const step = granularity === "week" ? 7 : 1;
  const buckets: Bucket[] = [];
  for (let d = range.from; d <= range.to; d = addDays(d, step)) {
    const end = addDays(d, step - 1) > range.to ? range.to : addDays(d, step - 1);
    const endInstant = startOf(addDays(end, 1)).getTime();
    buckets.push({
      key: d,
      from: d,
      to: end,
      count: rows.filter((r) => inWindow(r.createdAt, d, end)).length,
      total: rows.filter((r) => Date.parse(r.createdAt) < endInstant).length,
    });
  }

  const active = rows.filter((r) => r.status === "active");
  const mrrByKind = (["main", "branch"] as const).map((key) => {
    const shops = active.filter((r) => (key === "branch") === !!r.branchOf).length;
    return { key, shops, mrr: shops * monthly };
  });

  const attention: AttentionItem[] = [];
  for (const r of rows) {
    if (r.status === "demo" && r.trialEndsAt) {
      const left = Math.ceil((Date.parse(r.trialEndsAt) - now) / 86_400_000);
      if (left <= 0) attention.push({ id: r.id, name: r.name, ownerEmail: r.ownerEmail, daysLeft: 0, kind: "expired" });
      else if (left <= 2) attention.push({ id: r.id, name: r.name, ownerEmail: r.ownerEmail, daysLeft: left, kind: "ending" });
    } else if (r.status === "suspended") {
      attention.push({ id: r.id, name: r.name, ownerEmail: r.ownerEmail, daysLeft: null, kind: "suspended" });
    }
  }
  // Paying shops that stopped selling are the ones about to leave.
  for (const r of active) {
    const h = healthOf(r, now);
    if (h.health === "idle") attention.push({ id: r.id, name: r.name, ownerEmail: r.ownerEmail, daysLeft: h.days, kind: "idle" });
  }
  const order = { expired: 0, ending: 1, idle: 2, suspended: 3 } as const;
  attention.sort((a, b) => order[a.kind] - order[b.kind] || (a.daysLeft ?? 0) - (b.daysLeft ?? 0));

  return {
    range,
    granularity,
    newShops: inRange.length,
    newShopsPrev,
    active: active.length,
    demo: rows.filter((r) => r.status === "demo").length,
    suspended: rows.filter((r) => r.status === "suspended").length,
    total: rows.length,
    mrr: mrrByKind.reduce((s, p) => s + p.mrr, 0),
    converted: inRange.filter((r) => r.status === "active").length,
    buckets,
    mrrByKind,
    typeInRange: BUSINESS_TYPES.map((key) => ({ key, count: inRange.filter((r) => r.businessType === key).length })),
    attention,
  };
}
