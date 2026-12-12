import "server-only";
import { and, desc, eq, gte, lt, ne, sql } from "drizzle-orm";
import { addDays, daysBetween, startOf, type DateRange } from "./date-range";
import { db } from "./db";
import { customer, delivery, sale } from "./db/schema";

/*
 * Extra charges = the `extras` added on top of a bill at the till (ပို့ခ,
 * ထုပ်ပိုးခ, Service charge …). They live as jsonb on each sale; these
 * queries total them up by name for the extras page and the dashboard.
 */

/**
 * Delivery fee charged on a bill: extras flagged `delivery` at the till, or
 * (older bills, before the flag) a charge simply named "ပို့ခ".
 */
export const isDeliveryExtra = sql.raw(`((e->>'delivery') = 'true' or e->>'label' = 'ပို့ခ')`);
export const deliveryExtraSum = (extras: typeof sale.extras) =>
  sql<number>`coalesce((select sum((e->>'amount')::int) from jsonb_array_elements(${extras}) e where ${isDeliveryExtra}), 0)::int`;

const extrasSum = sql<number>`coalesce((select sum((e->>'amount')::int) from jsonb_array_elements(${sale.extras}) e), 0)::int`;
const hasExtras = sql`jsonb_array_length(${sale.extras}) > 0`;

export type ExtraByLabel = { label: string; amount: number; n: number };

/** Totals by charge name in a period, biggest first. */
async function byLabel(shopId: string, start: Date, end: Date): Promise<ExtraByLabel[]> {
  const res = await db.execute<{ label: string; amount: number; n: number }>(sql`
    select e->>'label' as label, sum((e->>'amount')::int)::int as amount, count(*)::int as n
    from ${sale}, jsonb_array_elements(${sale.extras}) e
    where ${sale.shopId} = ${shopId} and ${sale.createdAt} >= ${start} and ${sale.createdAt} < ${end}
    group by 1
    order by 2 desc`);
  return res.rows.map((r) => ({ label: r.label, amount: Number(r.amount), n: Number(r.n) }));
}

/** Summary for the dashboard card: total, the same-length period before, and by name. */
export async function getExtrasSummary(shopId: string, range: DateRange) {
  const len = daysBetween(range.from, range.to);
  const start = startOf(range.from);
  const end = startOf(addDays(range.to, 1));
  const prevStart = startOf(addDays(range.from, -len));
  const [labels, [cur], [prev], [fees]] = await Promise.all([
    byLabel(shopId, start, end),
    db
      .select({
        amount: sql<number>`coalesce(sum(${extrasSum}), 0)::int`,
        delivery: sql<number>`coalesce(sum(${deliveryExtraSum(sale.extras)}), 0)::int`,
        orders: sql<number>`count(*) filter (where ${hasExtras})::int`,
        all: sql<number>`count(*)::int`,
      })
      .from(sale)
      .where(and(eq(sale.shopId, shopId), gte(sale.createdAt, start), lt(sale.createdAt, end))),
    db
      .select({ amount: sql<number>`coalesce(sum(${extrasSum}), 0)::int` })
      .from(sale)
      .where(and(eq(sale.shopId, shopId), gte(sale.createdAt, prevStart), lt(sale.createdAt, start))),
    // Delivery fees recorded on deliveries in the period (cancelled ones don't count).
    db
      .select({
        shopPaid: sql<number>`coalesce(sum(${delivery.fee}) filter (where ${delivery.feeBy} = 'shop'), 0)::int`,
        shopPaidN: sql<number>`count(*) filter (where ${delivery.feeBy} = 'shop' and ${delivery.fee} > 0)::int`,
        rider: sql<number>`coalesce(sum(${delivery.fee}) filter (where ${delivery.feeBy} = 'rider'), 0)::int`,
      })
      .from(delivery)
      .where(and(eq(delivery.shopId, shopId), gte(delivery.createdAt, start), lt(delivery.createdAt, end), ne(delivery.status, "cancelled"))),
  ]);
  return {
    total: cur.amount,
    orders: cur.orders,
    allOrders: cur.all,
    previous: prev.amount,
    byLabel: labels,
    /** Delivery fee: charged on bills, paid by the shop, net; and what riders collected themselves (not shop money). */
    fees: { charged: cur.delivery, shopPaid: fees.shopPaid, shopPaidN: fees.shopPaidN, net: cur.delivery - fees.shopPaid, rider: fees.rider },
  };
}

export type ExtrasSummary = Awaited<ReturnType<typeof getExtrasSummary>>;

/** Extras page: the summary plus the latest bills that carried a charge. */
export async function getExtrasReport(shopId: string, range: DateRange, now = Date.now()) {
  const start = startOf(range.from);
  const end = startOf(addDays(range.to, 1));
  const [summary, bills] = await Promise.all([
    getExtrasSummary(shopId, range),
    db
      .select({ id: sale.id, receiptNo: sale.receiptNo, total: sale.total, extras: sale.extras, at: sale.createdAt, customer: customer.name })
      .from(sale)
      .leftJoin(customer, eq(sale.customerId, customer.id))
      .where(and(eq(sale.shopId, shopId), gte(sale.createdAt, start), lt(sale.createdAt, end), hasExtras))
      .orderBy(desc(sale.createdAt))
      .limit(30),
  ]);
  return {
    ...summary,
    bills: bills.map(({ at, ...b }) => ({ ...b, minutesAgo: Math.max(0, Math.round((now - at.getTime()) / 60_000)) })),
  };
}
