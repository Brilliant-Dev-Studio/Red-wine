import "server-only";
import { and, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { addDays, daysBetween, startOf, type DateRange } from "./date-range";
import { db } from "./db";
import { catalogItem, category, customer, payment, sale, saleItem, staff, type PaymentMethod } from "./db/schema";
import { getOpenCredit } from "./shop-dashboard-data";

export type Reports = Awaited<ReturnType<typeof getReports>>;
export type DayRow = { day: string; orders: number; revenue: number; discount: number; extras: number; cost: number; profit: number; due: number };
/** Who rang the sales up: one row per cashier (the owner's own sales have no staff). */
export type StaffRow = {
  id: string | null;
  name: string;
  orders: number;
  revenue: number;
  profit: number;
  discount: number;
  due: number;
  /** Money taken at the till for this cashier's sales, by method. */
  methods: { method: PaymentMethod; amount: number }[];
  top: { name: string; qty: number; revenue: number }[];
};
export type ItemRow = { key: string; name: string; kind: "product" | "service" | null; category: string; qty: number; revenue: number; cost: number; profit: number };

const YANGON_MS = 6.5 * 3_600_000;
const ymdOf = (d: Date) => new Date(d.getTime() + YANGON_MS).toISOString().slice(0, 10);

/** Zero every cost / profit figure, for staff without "viewCost" — so none leaves the server. */
export function hideCost(raw: Reports): Reports {
  return {
    ...raw,
    summary: { ...raw.summary, cost: 0, profit: 0 },
    previous: { ...raw.previous, cost: 0, profit: 0 },
    days: raw.days.map((d) => ({ ...d, cost: 0, profit: 0 })),
    trend: raw.trend.map((b) => ({ ...b, profit: 0 })),
    items: raw.items.map((i) => ({ ...i, cost: 0, profit: 0 })),
    categories: raw.categories.map((c) => ({ ...c, profit: 0 })),
    customers: raw.customers.map((c) => ({ ...c, profit: 0 })),
    staff: raw.staff.map((r) => ({ ...r, profit: 0 })),
  };
}

/** Everything the reports page shows for one shop and date range. */
export async function getReports(shopId: string, range: DateRange) {
  const len = daysBetween(range.from, range.to);
  const prevFrom = addDays(range.from, -len);
  const start = startOf(range.from);
  const end = startOf(addDays(range.to, 1));
  const inRange = and(eq(sale.shopId, shopId), gte(sale.createdAt, start), lt(sale.createdAt, end));

  const [sales, items, pays, buyers, byStaff] = await Promise.all([
    db
      .select({
        total: sale.total,
        discount: sale.discount,
        cost: sale.cost,
        due: sale.due,
        tip: sale.tip,
        extras: sql<number>`coalesce((select sum((e->>'amount')::int) from jsonb_array_elements(${sale.extras}) e), 0)::int`,
        at: sale.createdAt,
      })
      .from(sale)
      .where(and(eq(sale.shopId, shopId), gte(sale.createdAt, startOf(prevFrom)), lt(sale.createdAt, end))),
    db
      .select({
        itemId: saleItem.itemId,
        name: sql<string>`coalesce(${catalogItem.name}, ${saleItem.name})`,
        kind: catalogItem.kind,
        category: category.name,
        qty: sql<number>`sum(${saleItem.qty} * ${saleItem.unitFactor})::int`,
        revenue: sql<number>`sum(${saleItem.qty} * ${saleItem.price})::int`,
        cost: sql<number>`sum(${saleItem.qty} * ${saleItem.cost})::int`,
      })
      .from(saleItem)
      .innerJoin(sale, eq(saleItem.saleId, sale.id))
      .leftJoin(catalogItem, eq(saleItem.itemId, catalogItem.id))
      .leftJoin(category, eq(catalogItem.categoryId, category.id))
      .where(inRange)
      .groupBy(saleItem.itemId, sql`coalesce(${catalogItem.name}, ${saleItem.name})`, catalogItem.kind, category.name),
    db
      .select({ method: payment.method, kind: payment.kind, fx: sql<number>`coalesce(sum(${payment.amount} + coalesce(${payment.fxChange},0)) filter(where ${payment.fxCurrency} is not null),0)`.mapWith(Number), amount: sql<number>`sum(${payment.amount})::int`, n: sql<number>`count(*)::int` })
      .from(payment)
      .where(and(eq(payment.shopId, shopId), gte(payment.createdAt, start), lt(payment.createdAt, end)))
      .groupBy(payment.method, payment.kind),
    db
      .select({
        id: sale.customerId,
        name: customer.name,
        phone: customer.phone,
        orders: sql<number>`count(*)::int`,
        amount: sql<number>`sum(${sale.total})::int`,
        profit: sql<number>`sum(${sale.total} - ${sale.cost})::int`,
        due: sql<number>`sum(${sale.due})::int`,
        last: sql<Date>`max(${sale.createdAt})`,
      })
      .from(sale)
      .leftJoin(customer, eq(sale.customerId, customer.id))
      .where(inRange)
      .groupBy(sale.customerId, customer.name, customer.phone),
    staffBreakdown(shopId, inRange),
  ]);

  /* --- summary, this period and the one before --- */
  const cur = sales.filter((s) => s.at >= start);
  const prev = sales.filter((s) => s.at < start);
  const sum = (list: typeof sales) => {
    const t = { orders: list.length, revenue: 0, discount: 0, extras: 0, cost: 0, due: 0, tip: 0 };
    for (const s of list) {
      t.revenue += s.total;
      t.discount += s.discount;
      t.extras += s.extras;
      t.cost += s.cost;
      t.due += s.due;
      t.tip += s.tip;
    }
    return { ...t, gross: t.revenue + t.discount - t.extras, profit: t.revenue - t.cost };
  };
  const summary = sum(cur);
  const previous = sum(prev);

  /* --- one row per day (Yangon), newest first --- */
  const byDay = new Map<string, DayRow>();
  for (let d = range.from; d <= range.to; d = addDays(d, 1)) byDay.set(d, { day: d, orders: 0, revenue: 0, discount: 0, extras: 0, cost: 0, profit: 0, due: 0 });
  for (const s of cur) {
    const r = byDay.get(ymdOf(s.at));
    if (!r) continue;
    r.orders++;
    r.revenue += s.total;
    r.discount += s.discount;
    r.extras += s.extras;
    r.cost += s.cost;
    r.profit += s.total - s.cost;
    r.due += s.due;
  }
  const days = [...byDay.values()];

  /* --- chart buckets: per day, or per week for long ranges --- */
  const step = len > 45 ? 7 : 1;
  const trend: { from: string; to: string; revenue: number; profit: number; orders: number }[] = [];
  for (let i = 0; i < days.length; i += step) {
    const chunk = days.slice(i, i + step);
    trend.push({
      from: chunk[0].day,
      to: chunk[chunk.length - 1].day,
      revenue: chunk.reduce((t, r) => t + r.revenue, 0),
      profit: chunk.reduce((t, r) => t + r.profit, 0),
      orders: chunk.reduce((t, r) => t + r.orders, 0),
    });
  }

  /* --- items and categories --- */
  const itemRows: ItemRow[] = items
    .map((r) => ({
      key: r.itemId ?? `name:${r.name}`,
      name: r.name,
      kind: r.kind,
      category: r.category ?? "အမျိုးအစား မရှိ",
      qty: r.qty,
      revenue: r.revenue,
      cost: r.cost,
      profit: r.revenue - r.cost,
    }))
    .sort((a, b) => b.revenue - a.revenue);
  const cats = new Map<string, { name: string; revenue: number; profit: number; qty: number; items: number }>();
  for (const it of itemRows) {
    const c = cats.get(it.category) ?? { name: it.category, revenue: 0, profit: 0, qty: 0, items: 0 };
    c.revenue += it.revenue;
    c.profit += it.profit;
    c.qty += it.qty;
    c.items++;
    cats.set(it.category, c);
  }
  const categories = [...cats.values()].sort((a, b) => b.revenue - a.revenue);

  /* --- money in, by method: at the till vs credit paid back --- */
  const METHOD_ORDER: PaymentMethod[] = ["cash", "kbzpay", "wavepay", "ayapay", "bank"];
  const payments = METHOD_ORDER.map((m) => {
    const s = pays.find((p) => p.method === m && p.kind === "sale");
    const r = pays.find((p) => p.method === m && p.kind === "repay");
    return { method: m, sale: s?.amount ?? 0, repay: r?.amount ?? 0, amount: (s?.amount ?? 0) + (r?.amount ?? 0), n: (s?.n ?? 0) + (r?.n ?? 0) };
  });

  /* --- customers: named ones ranked, walk-ins folded into one line --- */
  const walkIn = buyers.find((b) => !b.id);
  const customers = buyers
    .filter((b) => b.id)
    .map((b) => ({ id: b.id!, name: b.name ?? "—", phone: b.phone, orders: b.orders, amount: b.amount, profit: b.profit, due: b.due, last: new Date(b.last).toISOString() }))
    .sort((a, b) => b.amount - a.amount);

  return {
    drawerReceipts: (payments.find(p => p.method === "cash")?.amount ?? 0) - pays.reduce((sum, p) => sum + p.fx, 0),
    summary,
    previous,
    days,
    trend,
    granularity: step === 7 ? ("week" as const) : ("day" as const),
    items: itemRows,
    categories,
    payments,
    customers,
    walkIn: walkIn ? { orders: walkIn.orders, amount: walkIn.amount } : { orders: 0, amount: 0 },
    staff: byStaff,
  };
}

const METHODS: PaymentMethod[] = ["cash", "kbzpay", "wavepay", "ayapay", "bank"];

/** Per cashier: totals, money taken by method, and their best-selling items. */
async function staffBreakdown(shopId: string, inRange: ReturnType<typeof and>): Promise<StaffRow[]> {
  const [totals, pays, tops] = await Promise.all([
    db
      .select({
        id: sale.staffId,
        name: staff.name,
        orders: sql<number>`count(*)::int`,
        revenue: sql<number>`coalesce(sum(${sale.total}), 0)::int`,
        profit: sql<number>`coalesce(sum(${sale.total} - ${sale.cost}), 0)::int`,
        discount: sql<number>`coalesce(sum(${sale.discount}), 0)::int`,
        due: sql<number>`coalesce(sum(${sale.due}), 0)::int`,
      })
      .from(sale)
      .leftJoin(staff, eq(sale.staffId, staff.id))
      .where(inRange)
      .groupBy(sale.staffId, staff.name),
    db
      .select({ id: sale.staffId, method: payment.method, amount: sql<number>`sum(${payment.amount})::int` })
      .from(payment)
      .innerJoin(sale, eq(payment.saleId, sale.id))
      .where(and(inRange, eq(payment.kind, "sale")))
      .groupBy(sale.staffId, payment.method),
    db
      .select({
        id: sale.staffId,
        name: sql<string>`coalesce(${catalogItem.name}, ${saleItem.name})`,
        qty: sql<number>`sum(${saleItem.qty} * ${saleItem.unitFactor})::int`,
        revenue: sql<number>`sum(${saleItem.qty} * ${saleItem.price})::int`,
      })
      .from(saleItem)
      .innerJoin(sale, eq(saleItem.saleId, sale.id))
      .leftJoin(catalogItem, eq(saleItem.itemId, catalogItem.id))
      .where(inRange)
      .groupBy(sale.staffId, sql`coalesce(${catalogItem.name}, ${saleItem.name})`),
  ]);
  return totals
    .map((t) => ({
      id: t.id,
      name: t.id ? (t.name ?? "ဖျက်ထားတဲ့ ဝန်ထမ်း") : "ပိုင်ရှင်",
      orders: t.orders,
      revenue: t.revenue,
      profit: t.profit,
      discount: t.discount,
      due: t.due,
      methods: METHODS.map((method) => ({ method, amount: pays.find((p) => p.id === t.id && p.method === method)?.amount ?? 0 })),
      top: tops
        .filter((x) => x.id === t.id)
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 5)
        .map(({ name, qty, revenue }) => ({ name, qty, revenue })),
    }))
    .sort((a, b) => b.revenue - a.revenue);
}

export type ShopTotals = {
  id: string;
  name: string;
  main: boolean;
  orders: number;
  revenue: number;
  profit: number;
  /** Credit given in the range. */
  due: number;
  discount: number;
  /** Credit still unpaid today, across all time. */
  owing: number;
  owingCustomers: number;
  /** Money in (sales + credit paid back) in the range, by method. */
  methods: { method: PaymentMethod; amount: number }[];
};

/** Per-shop totals across an owner's shops (main + branches) for one range, biggest first. */
export async function getShopsSummary(shops: { id: string; name: string; main: boolean }[], range: DateRange): Promise<ShopTotals[]> {
  if (shops.length < 2) return [];
  const start = startOf(range.from);
  const end = startOf(addDays(range.to, 1));
  const ids = shops.map((s) => s.id);
  const [rows, pays, owing] = await Promise.all([
    db
      .select({
        shopId: sale.shopId,
        orders: sql<number>`count(*)::int`,
        revenue: sql<number>`coalesce(sum(${sale.total}), 0)::int`,
        profit: sql<number>`coalesce(sum(${sale.total} - ${sale.cost}), 0)::int`,
        due: sql<number>`coalesce(sum(${sale.due}), 0)::int`,
        discount: sql<number>`coalesce(sum(${sale.discount}), 0)::int`,
      })
      .from(sale)
      .where(and(inArray(sale.shopId, ids), gte(sale.createdAt, start), lt(sale.createdAt, end)))
      .groupBy(sale.shopId),
    db
      .select({ shopId: payment.shopId, method: payment.method, amount: sql<number>`sum(${payment.amount})::int` })
      .from(payment)
      .where(and(inArray(payment.shopId, ids), gte(payment.createdAt, start), lt(payment.createdAt, end)))
      .groupBy(payment.shopId, payment.method),
    Promise.all(shops.map((s) => getOpenCredit(s.id))),
  ]);
  return shops
    .map((s, i) => {
      const r = rows.find((x) => x.shopId === s.id);
      return {
        id: s.id,
        name: s.name,
        main: s.main,
        orders: r?.orders ?? 0,
        revenue: r?.revenue ?? 0,
        profit: r?.profit ?? 0,
        due: r?.due ?? 0,
        discount: r?.discount ?? 0,
        owing: owing[i].reduce((t, d) => t + d.owed, 0),
        owingCustomers: owing[i].length,
        methods: METHODS.map((method) => ({ method, amount: pays.find((p) => p.shopId === s.id && p.method === method)?.amount ?? 0 })),
      };
    })
    .sort((a, b) => b.revenue - a.revenue);
}
