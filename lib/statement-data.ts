import "server-only";
import { methodLabel } from "@/app/_components/payment-method";
import { and, asc, eq, gte, isNull, lt, lte, or, sql } from "drizzle-orm";
import { addDays, daysBetween, startOf, todayYmd } from "./date-range";
import { db } from "./db";
import { customer, payment, sale } from "./db/schema";
import { receiptInfo, type ReceiptInfo } from "./shop-settings";
import type { shop as shopTable } from "./db/schema";

/*
 * Printable customer statement (ဖောက်သည် စာရင်းရှင်းတမ်း) and credit
 * repayment receipt (အကြွေးဆပ် ပြေစာ). Everything is scoped to the shop that
 * is signed in; ids from another shop simply are not found.
 *
 * Money a customer owes on a sale is what was left unpaid at the till:
 * the sale's current `due` plus every repayment made against it since.
 * The balance at any moment is that, summed over sales up to then, minus
 * the repayments made up to then.
 */

type Shop = typeof shopTable.$inferSelect;

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isYmd = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
/** Longest statement period, in days. */
const MAX_DAYS = 731;

/** ?from=YYYY-MM-DD&to=YYYY-MM-DD (Yangon days, inclusive). Defaults to the last 90 days. */
export function statementRange(from: unknown, to: unknown) {
  const today = todayYmd();
  let a = isYmd(from) ? from : addDays(today, -89);
  let b = isYmd(to) ? to : today;
  if (a > b) [a, b] = [b, a];
  if (b > today) b = today;
  if (a > b) a = b;
  if (daysBetween(a, b) > MAX_DAYS) a = addDays(b, -(MAX_DAYS - 1));
  return { from: a, to: b };
}

/** What a sale left owing at the till (current due + repaid since). */
const owedAtSale = sql<number>`(${sale.due} + coalesce((select sum(p.amount) from ${payment} p where p.sale_id = ${sale.id} and p.kind = 'repay'), 0))::int`;
/** A repayment's id: its shared repay id, or the row's own id for old rows without one. */
const repayKey = sql<string>`coalesce(${payment.repayId}, ${payment.id})`;

export type StatementRow =
  | { kind: "sale"; id: string; at: string; no: string | null; total: number; paid: number; owed: number; balance: number }
  | { kind: "repay"; id: string; at: string; method: string; amount: number; balance: number };

export type Statement = {
  info: ReceiptInfo;
  customer: { id: string; name: string; phone: string | null; address: string | null };
  from: string;
  to: string;
  opening: number;
  rows: StatementRow[];
  /** Sum of sale totals / credit taken / repaid within the period. */
  bought: number;
  credit: number;
  repaid: number;
  closing: number;
  printedAt: string;
};

const receiptNo = (n: number | null) => (n ? `#${String(n).padStart(5, "0")}` : null);

export async function getStatement(shop: Shop, customerId: string, from: string, to: string): Promise<Statement | null> {
  if (!UUID.test(customerId)) return null;
  const [c] = await db
    .select({ id: customer.id, name: customer.name, phone: customer.phone, address: customer.address })
    .from(customer)
    .where(and(eq(customer.id, customerId), eq(customer.shopId, shop.id)));
  if (!c) return null;

  const start = startOf(from);
  const end = startOf(addDays(to, 1));
  const ofSales = and(eq(sale.shopId, shop.id), eq(sale.customerId, c.id));
  const ofRepays = and(eq(payment.shopId, shop.id), eq(payment.customerId, c.id), eq(payment.kind, "repay"));

  const [[before], [repaidBefore], sales, repays] = await Promise.all([
    db.select({ owed: sql<number>`coalesce(sum(${owedAtSale}), 0)::int` }).from(sale).where(and(ofSales, lt(sale.createdAt, start))),
    db.select({ amount: sql<number>`coalesce(sum(${payment.amount}), 0)::int` }).from(payment).where(and(ofRepays, lt(payment.createdAt, start))),
    db
      .select({ id: sale.id, receiptNo: sale.receiptNo, at: sale.createdAt, total: sale.total, owed: owedAtSale })
      .from(sale)
      .where(and(ofSales, gte(sale.createdAt, start), lt(sale.createdAt, end)))
      .orderBy(asc(sale.createdAt))
      .limit(5000),
    db
      .select({ id: repayKey, at: sql<Date>`min(${payment.createdAt})`, method: sql<string>`min(${payment.method})`, amount: sql<number>`sum(${payment.amount})::int` })
      .from(payment)
      .where(and(ofRepays, gte(payment.createdAt, start), lt(payment.createdAt, end)))
      .groupBy(repayKey)
      .orderBy(asc(sql`min(${payment.createdAt})`))
      .limit(5000),
  ]);

  const opening = (before?.owed ?? 0) - (repaidBefore?.amount ?? 0);
  // Merge by time; a sale and a repayment at the same moment: sale first.
  const events = [
    ...sales.map((s) => ({ t: s.at.getTime(), o: 0, s })),
    ...repays.map((r) => ({ t: new Date(r.at).getTime(), o: 1, r })),
  ].sort((x, y) => x.t - y.t || x.o - y.o);

  let balance = opening;
  let bought = 0;
  let credit = 0;
  let repaid = 0;
  const rows: StatementRow[] = events.map((e) => {
    if ("s" in e && e.s) {
      const s = e.s;
      balance += s.owed;
      bought += s.total;
      credit += s.owed;
      return { kind: "sale", id: s.id, at: s.at.toISOString(), no: receiptNo(s.receiptNo), total: s.total, paid: Math.max(0, s.total - s.owed), owed: s.owed, balance };
    }
    const r = (e as { r: (typeof repays)[number] }).r;
    balance -= r.amount;
    repaid += r.amount;
    return { kind: "repay", id: r.id, at: new Date(r.at).toISOString(), method: methodLabel(r.method), amount: r.amount, balance };
  });

  return { info: receiptInfo(shop), customer: c, from, to, opening, rows, bought, credit, repaid, closing: balance, printedAt: new Date().toISOString() };
}

export type RepayDoc = {
  info: ReceiptInfo;
  id: string;
  at: string;
  customer: { id: string; name: string; phone: string | null } | null;
  method: string;
  amount: number;
  before: number;
  after: number;
  /** Bills this repayment went to. */
  bills: { no: string | null; at: string; amount: number }[];
};

/** One repayment (all its rows), by repay id — or a payment id for old rows without one. */
export async function getRepayDoc(shop: Shop, id: string): Promise<RepayDoc | null> {
  if (!UUID.test(id)) return null;
  const rows = await db
    .select({ customerId: payment.customerId, method: payment.method, amount: payment.amount, at: payment.createdAt, saleNo: sale.receiptNo, saleAt: sale.createdAt })
    .from(payment)
    .leftJoin(sale, eq(payment.saleId, sale.id))
    .where(and(eq(payment.shopId, shop.id), eq(payment.kind, "repay"), or(eq(payment.repayId, id), and(isNull(payment.repayId), eq(payment.id, id)))))
    .orderBy(asc(payment.createdAt));
  if (!rows.length) return null;

  const at = rows[0].at;
  const amount = rows.reduce((t, r) => t + r.amount, 0);
  const customerId = rows[0].customerId;
  let c: RepayDoc["customer"] = null;
  let after = 0;
  if (customerId) {
    const [[row], [owed], [repaid]] = await Promise.all([
      db.select({ id: customer.id, name: customer.name, phone: customer.phone }).from(customer).where(and(eq(customer.id, customerId), eq(customer.shopId, shop.id))),
      db
        .select({ v: sql<number>`coalesce(sum(${owedAtSale}), 0)::int` })
        .from(sale)
        .where(and(eq(sale.shopId, shop.id), eq(sale.customerId, customerId), lte(sale.createdAt, at))),
      // Repayments up to and including this one (same instant = same repayment).
      db
        .select({ v: sql<number>`coalesce(sum(${payment.amount}), 0)::int` })
        .from(payment)
        .where(and(eq(payment.shopId, shop.id), eq(payment.customerId, customerId), eq(payment.kind, "repay"), lte(payment.createdAt, at))),
    ]);
    c = row ?? null;
    after = Math.max(0, (owed?.v ?? 0) - (repaid?.v ?? 0));
  }

  return {
    info: receiptInfo(shop),
    id,
    at: at.toISOString(),
    customer: c,
    method: methodLabel(rows[0].method),
    amount,
    before: after + amount,
    after,
    bills: rows.map((r) => ({ no: receiptNo(r.saleNo), at: (r.saleAt ?? r.at).toISOString(), amount: r.amount })),
  };
}
