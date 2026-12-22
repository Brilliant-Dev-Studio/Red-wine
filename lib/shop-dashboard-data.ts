import "server-only";
import { and, asc, desc, eq, gt, gte, inArray, isNotNull, isNull, lt, lte, sql, sum } from "drizzle-orm";
import { addDays, daysBetween, startOf, todayYmd, type DateRange } from "./date-range";
import { db } from "./db";
import { catalogItem, customer, payment, sale, saleItem, staff, type PaymentMethod } from "./db/schema";

const YANGON_MS = 6.5 * 3_600_000;

export type TrendBucket = { from: string; to: string; revenue: number; profit: number; orders: number };

export type ShopDashboard = Awaited<ReturnType<typeof getShopDashboard>>;

/** Everything the shop home page shows, for one shop and date range. */
export async function getShopDashboard(shopId: string, range: DateRange, now = Date.now()) {
  const len = daysBetween(range.from, range.to);
  const prevFrom = addDays(range.from, -len);
  const start = startOf(range.from);
  const end = startOf(addDays(range.to, 1));
  const today = todayYmd(now);
  const inRange = and(eq(sale.shopId, shopId), gte(sale.createdAt, start), lt(sale.createdAt, end));

  const [rows, todayRows, [stock], lowStock, top, pays, debtors, recent] = await Promise.all([
    db
      .select({ total: sale.total, cost: sale.cost, at: sale.createdAt })
      .from(sale)
      .where(and(eq(sale.shopId, shopId), gte(sale.createdAt, startOf(prevFrom)), lt(sale.createdAt, end))),
    db
      .select({ total: sale.total, cost: sale.cost, at: sale.createdAt })
      .from(sale)
      .where(and(eq(sale.shopId, shopId), gte(sale.createdAt, startOf(addDays(today, -1))))),
    db
      .select({
        value: sql<number>`coalesce(sum(${catalogItem.stock} * ${catalogItem.cost}), 0)::int`,
        retail: sql<number>`coalesce(sum(${catalogItem.stock} * ${catalogItem.price}), 0)::int`,
        units: sql<number>`coalesce(sum(${catalogItem.stock}), 0)::int`,
        products: sql<number>`count(*)::int`,
        low: sql<number>`count(*) filter (where ${catalogItem.stock} <= ${catalogItem.lowStockAt})::int`,
      })
      .from(catalogItem)
      .where(and(eq(catalogItem.shopId, shopId), eq(catalogItem.kind, "product"))),
    db
      .select({ id: catalogItem.id, name: catalogItem.name, stock: catalogItem.stock, lowStockAt: catalogItem.lowStockAt, unit: catalogItem.unit, imageUrl: catalogItem.imageUrl })
      .from(catalogItem)
      .where(and(eq(catalogItem.shopId, shopId), isNotNull(catalogItem.stock), lte(catalogItem.stock, catalogItem.lowStockAt)))
      .orderBy(asc(catalogItem.stock), asc(catalogItem.name))
      .limit(6),
    db
      .select({
        name: saleItem.name,
        itemId: sql<string | null>`max(${saleItem.itemId})`,
        imageUrl: sql<string | null>`max(${catalogItem.imageUrl})`,
        qty: sql<number>`sum(${saleItem.qty} * ${saleItem.unitFactor})::int`,
        revenue: sql<number>`sum(${saleItem.qty} * ${saleItem.price})::int`,
        profit: sql<number>`sum(${saleItem.qty} * (${saleItem.price} - ${saleItem.cost}))::int`,
      })
      .from(saleItem)
      .innerJoin(sale, eq(saleItem.saleId, sale.id))
      .leftJoin(catalogItem, eq(saleItem.itemId, catalogItem.id))
      .where(inRange)
      .groupBy(saleItem.name)
      .orderBy(desc(sql`sum(${saleItem.qty} * ${saleItem.price})`))
      .limit(5),
    db
      .select({
        method: payment.method,
        amount: sql<number>`sum(${payment.amount})`.mapWith(Number),
        fx: sql<number>`coalesce(sum(${payment.amount} + coalesce(${payment.fxChange},0)) filter(where ${payment.fxCurrency} is not null),0)`.mapWith(Number),
        n: sql<number>`count(*)::int`,
      })
      .from(payment)
      .where(and(eq(payment.shopId, shopId), gte(payment.createdAt, start), lt(payment.createdAt, end)))
      .groupBy(payment.method),
    getOpenCredit(shopId, now),
    db
      .select({
        id: sale.id,
        receiptNo: sale.receiptNo,
        total: sale.total,
        due: sale.due,
        items: sale.itemCount,
        at: sale.createdAt,
        customer: customer.name,
        staff: staff.name,
        // First few lines with their product photo, for the thumbnail stack.
        lines: sql<{ name: string; img: string | null }[]>`coalesce((select json_agg(x) from (select si.name, ci.image_url as img from sale_item si left join catalog_item ci on ci.id = si.item_id where si.sale_id = ${sale.id} order by si.id limit 3) x), '[]'::json)`,
      })
      .from(sale)
      .leftJoin(customer, eq(sale.customerId, customer.id))
      .leftJoin(staff, eq(sale.staffId, staff.id))
      .where(eq(sale.shopId, shopId))
      .orderBy(desc(sale.createdAt))
      .limit(6),
  ]);

  /* --- range totals and the same-length period before it --- */
  const cur = rows.filter((r) => r.at >= start);
  const prev = rows.filter((r) => r.at < start);
  const tally = (list: { total: number; cost: number }[]) => {
    const revenue = list.reduce((t, r) => t + r.total, 0);
    return { revenue, profit: revenue - list.reduce((t, r) => t + r.cost, 0), orders: list.length };
  };
  const totals = tally(cur);
  const previous = tally(prev);

  /* --- today vs yesterday (same time of day) --- */
  const todayStart = startOf(today).getTime();
  const sinceMidnight = now - todayStart;
  const t = tally(todayRows.filter((r) => r.at.getTime() >= todayStart));
  const y = tally(todayRows.filter((r) => r.at.getTime() < todayStart && r.at.getTime() < todayStart - 86_400_000 + sinceMidnight));

  /* --- trend: per day, or per week for long ranges --- */
  const step = len > 45 ? 7 : 1;
  const trend: TrendBucket[] = [];
  for (let d = range.from; d <= range.to; d = addDays(d, step)) {
    const last = addDays(d, step - 1) > range.to ? range.to : addDays(d, step - 1);
    const a = startOf(d).getTime();
    const b = startOf(addDays(last, 1)).getTime();
    trend.push({ from: d, to: last, ...tally(cur.filter((r) => r.at.getTime() >= a && r.at.getTime() < b)) });
  }

  /* --- busy hours (Yangon), 7am–9pm --- */
  const hours = Array.from({ length: 15 }, (_, i) => ({ hour: i + 7, orders: 0 }));
  for (const r of cur) {
    const h = new Date(r.at.getTime() + YANGON_MS).getUTCHours();
    const slot = hours.find((x) => x.hour === h);
    if (slot) slot.orders++;
  }

  const creditTotal = debtors.reduce((t, d) => t + d.owed, 0);

  const METHOD_ORDER: PaymentMethod[] = ["cash", "kbzpay", "wavepay", "ayapay", "bank"];
  const payments = METHOD_ORDER.map((m) => {
    const p = pays.find((x) => x.method === m);
    return { method: m, amount: p?.amount ?? 0, n: p?.n ?? 0 };
  });

  return {
    totals,
    previous,
    today: t,
    yesterday: y,
    trend,
    granularity: step === 7 ? ("week" as const) : ("day" as const),
    hours,
    stock,
    lowStock,
    top,
    payments,
    // Foreign notes stay separate; the change came from the local drawer.
    drawerReceipts: (pays.find(p => p.method === "cash")?.amount ?? 0) - pays.reduce((sum, p) => sum + p.fx, 0),
    debtors: debtors.slice(0, 5),
    debtorCount: debtors.length,
    overdueCount: debtors.filter((d) => d.overdueDays > 0).length,
    creditTotal,
    recent: recent.map((r) => ({ ...r, minutesAgo: Math.max(0, Math.round((now - r.at.getTime()) / 60_000)) })),
  };
}

/** % change, or null when there's nothing to compare against. */
export function change(cur: number, prev: number) {
  if (!prev) return null;
  return Math.round(((cur - prev) / Math.abs(prev)) * 100);
}

/**
 * Customers who still owe, most overdue first. Repayments (payments with no
 * sale) settle each customer's oldest credit first; `overdueDays` counts from
 * the oldest open bill's due date. Shared by the home page and the bell.
 */
export async function getOpenCredit(shopId: string, now = Date.now()) {
  const [credit, repaid] = await Promise.all([
    db
      .select({ customerId: sale.customerId, due: sale.due, dueAt: sale.dueAt, at: sale.createdAt })
      .from(sale)
      .where(and(eq(sale.shopId, shopId), gt(sale.due, 0)))
      .orderBy(asc(sale.createdAt)),
    db
      .select({ customerId: payment.customerId, amount: sum(payment.amount) })
      .from(payment)
      .where(and(eq(payment.shopId, shopId), isNull(payment.saleId)))
      .groupBy(payment.customerId),
  ]);
  const paidBack = new Map(repaid.map((r) => [r.customerId, Number(r.amount ?? 0)]));
  const owing = new Map<string, { owed: number; oldestDueAt: Date | null; since: Date }>();
  for (const c of credit) {
    if (!c.customerId) continue;
    let left = paidBack.get(c.customerId) ?? 0;
    const settled = Math.min(left, c.due);
    left -= settled;
    paidBack.set(c.customerId, left);
    const open = c.due - settled;
    if (open <= 0) continue;
    const o = owing.get(c.customerId) ?? { owed: 0, oldestDueAt: c.dueAt, since: c.at };
    o.owed += open;
    owing.set(c.customerId, o);
  }
  const names = owing.size
    ? await db.select({ id: customer.id, name: customer.name, phone: customer.phone }).from(customer).where(inArray(customer.id, [...owing.keys()]))
    : [];
  return names
    .map((c) => {
      const o = owing.get(c.id)!;
      const overdueDays = o.oldestDueAt && o.oldestDueAt.getTime() < now ? Math.floor((now - o.oldestDueAt.getTime()) / 86_400_000) : 0;
      return { ...c, owed: o.owed, overdueDays, sinceDays: Math.floor((now - o.since.getTime()) / 86_400_000) };
    })
    .sort((a, b) => b.overdueDays - a.overdueDays || b.owed - a.owed);
}
