import "server-only";
import { and, desc, eq, gte, lt, sql } from "drizzle-orm";
import { addDays, startOf } from "./date-range";
import { operationReport, type OperationReport, type ReportAccess } from "./operations-report";
import { db } from "./db";
import { payment, PAYMENT_METHODS, sale, saleItem, staff, type PaymentMethod } from "./db/schema";
import { shopSettings } from "./shop-settings";
import type { shop as shopTable } from "./db/schema";

/*
 * Z-report / daily close (နေ့ချုပ်): one Yangon calendar day of one shop.
 * Sales are counted by when they were rung up; money in by when it was
 * received, so credit paid back today counts today even for an old bill.
 * Tips are on top of the bill and not in the payment rows.
 */

export type ZMethodRow = { method: PaymentMethod; sale: number; repay: number; n: number };

export type ZReport = {
  day: string;
  operations: OperationReport;
  orders: number;
  /** Units sold (as rung up, e.g. 2 ဖာ = 2). */
  items: number;
  /** Line sum before discount and extras. */
  gross: number;
  discount: number;
  extras: number;
  extrasByLabel: { label: string; amount: number }[];
  /** What the bills came to (gross − discount + extras). */
  net: number;
  tip: number;
  /** Paid at the till for today's bills. */
  paidAtSale: number;
  /** Left on credit when the bill was rung up. */
  creditSold: number;
  /** Of that, still owed now. */
  creditOpen: number;
  repay: number;
  repayCount: number;
  methods: ZMethodRow[];
  /** Foreign cash taken today: per currency, what came in (its smallest units), its value and the change paid out in shop currency. */
  fx: { code: string; amount: number; value: number; change: number; n: number }[];
  /** Cost of goods; null when the viewer may not see costs. */
  cost: number | null;
  byStaff: { name: string | null; orders: number; amount: number }[];
  top: { name: string; qty: number; amount: number }[];
  firstNo: number | null;
  lastNo: number | null;
};

export async function getZReport(shop: typeof shopTable.$inferSelect, day: string, { showCost, access }: { showCost: boolean; access: ReportAccess }): Promise<ZReport> {
  const start = startOf(day);
  const end = startOf(addDays(day, 1));
  const ofDay = and(eq(sale.shopId, shop.id), gte(sale.createdAt, start), lt(sale.createdAt, end));
  const extrasSum = sql<number>`coalesce((select sum((e->>'amount')::int) from jsonb_array_elements(${sale.extras}) e), 0)`;

  const [[tot], [lines], pays, [atSale], fxRows, extras, people, top, operations] = await Promise.all([
    db
      .select({
        orders: sql<number>`count(*)::int`,
        net: sql<number>`coalesce(sum(${sale.total}), 0)::int`,
        discount: sql<number>`coalesce(sum(${sale.discount}), 0)::int`,
        extras: sql<number>`coalesce(sum(${extrasSum}), 0)::int`,
        cost: sql<number>`coalesce(sum(${sale.cost}), 0)::int`,
        due: sql<number>`coalesce(sum(${sale.due}), 0)::int`,
        tip: sql<number>`coalesce(sum(${sale.tip}), 0)::int`,
        firstNo: sql<number | null>`min(${sale.receiptNo})`,
        lastNo: sql<number | null>`max(${sale.receiptNo})`,
      })
      .from(sale)
      .where(ofDay),
    db
      .select({ items: sql<number>`coalesce(sum(${saleItem.qty}), 0)::int` })
      .from(saleItem)
      .innerJoin(sale, eq(saleItem.saleId, sale.id))
      .where(ofDay),
    db
      .select({ method: payment.method, kind: payment.kind, amount: sql<number>`sum(${payment.amount})::int`, n: sql<number>`count(distinct coalesce(${payment.repayId}, ${payment.id}))::int` })
      .from(payment)
      .where(and(eq(payment.shopId, shop.id), gte(payment.createdAt, start), lt(payment.createdAt, end)))
      .groupBy(payment.method, payment.kind),
    // Paid at the till for the bills of this day (for credit sold = net − this).
    db
      .select({ amount: sql<number>`coalesce(sum(${payment.amount}), 0)::int` })
      .from(payment)
      .innerJoin(sale, eq(payment.saleId, sale.id))
      .where(and(ofDay, eq(payment.kind, "sale"))),
    db
      .select({
        code: payment.fxCurrency,
        amount: sql<number>`coalesce(sum(${payment.fxAmount}), 0)::int`,
        value: sql<number>`coalesce(sum(${payment.amount}), 0)::int`,
        change: sql<number>`coalesce(sum(${payment.fxChange}), 0)::int`,
        n: sql<number>`count(*)::int`,
      })
      .from(payment)
      .where(and(eq(payment.shopId, shop.id), gte(payment.createdAt, start), lt(payment.createdAt, end), sql`${payment.fxCurrency} is not null`))
      .groupBy(payment.fxCurrency),
    db.execute<{ label: string; amount: number }>(sql`
      select e->>'label' as label, sum((e->>'amount')::int)::int as amount
      from ${sale}, jsonb_array_elements(${sale.extras}) e
      where ${sale.shopId} = ${shop.id} and ${sale.createdAt} >= ${start} and ${sale.createdAt} < ${end}
      group by 1 order by 2 desc`),
    db
      .select({ name: staff.name, orders: sql<number>`count(*)::int`, amount: sql<number>`sum(${sale.total})::int` })
      .from(sale)
      .leftJoin(staff, eq(sale.staffId, staff.id))
      .where(ofDay)
      .groupBy(sale.staffId, staff.name)
      .orderBy(desc(sql`sum(${sale.total})`)),
    db
      .select({ name: saleItem.name, qty: sql<number>`sum(${saleItem.qty})::int`, amount: sql<number>`sum(${saleItem.qty} * ${saleItem.price})::int` })
      .from(saleItem)
      .innerJoin(sale, eq(saleItem.saleId, sale.id))
      .where(ofDay)
      .groupBy(saleItem.name)
      .orderBy(desc(sql`sum(${saleItem.qty} * ${saleItem.price})`))
      .limit(10),
    operationReport(shop.id, { from: day, to: day }, access),
  ]);

  // Methods the till offers, plus any that took money today anyway.
  const offered = shopSettings(shop.settings).methods;
  const methods: ZMethodRow[] = PAYMENT_METHODS.map((m) => {
    const s = pays.find((p) => p.method === m && p.kind === "sale");
    const r = pays.find((p) => p.method === m && p.kind === "repay");
    return { method: m, sale: s?.amount ?? 0, repay: r?.amount ?? 0, n: (s?.n ?? 0) + (r?.n ?? 0) };
  }).filter((r) => offered.includes(r.method) || r.sale || r.repay);

  const repayRows = pays.filter((p) => p.kind === "repay");
  return {
    day,
    operations,
    orders: tot.orders,
    items: lines.items,
    gross: tot.net + tot.discount - tot.extras,
    discount: tot.discount,
    extras: tot.extras,
    extrasByLabel: extras.rows.map((r) => ({ label: r.label, amount: Number(r.amount) })),
    net: tot.net,
    tip: tot.tip,
    paidAtSale: atSale.amount,
    creditSold: Math.max(0, tot.net - atSale.amount),
    creditOpen: tot.due,
    repay: repayRows.reduce((t, p) => t + p.amount, 0),
    repayCount: repayRows.reduce((t, p) => t + p.n, 0),
    methods,
    fx: fxRows.filter((r) => r.code).map((r) => ({ code: r.code!, amount: r.amount, value: r.value, change: r.change, n: r.n })),
    cost: showCost ? tot.cost : null,
    byStaff: people.map((p) => ({ name: p.name, orders: p.orders, amount: p.amount })),
    top,
    firstNo: tot.firstNo === null ? null : Number(tot.firstNo),
    lastNo: tot.lastNo === null ? null : Number(tot.lastNo),
  };
}

/** Is this a real YYYY-MM-DD? */
export const isYmd = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s);
