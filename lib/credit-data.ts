import "server-only";
import { and, desc, eq, gt, gte, sql } from "drizzle-orm";
import { db } from "./db";
import { customer, payment, sale, type PaymentMethod } from "./db/schema";

const DAY = 86_400_000;
export const REPAY_PAGE = 20;
/** Credit older than this many days is flagged. */
export const OLD_DAYS = 30;

export type OpenBill = { id: string; receiptNo: number | null; at: string; total: number; due: number };
export type Debtor = Awaited<ReturnType<typeof getDebtors>>[number];

/** Customers who still owe, with their open bills (oldest first). */
export async function getDebtors(shopId: string) {
  const lastPaid = sql<string | null>`(select max(${payment.createdAt}) from ${payment} where ${payment.customerId} = ${customer.id} and ${payment.kind} = 'repay')`;
  const rows = await db
    .select({
      id: customer.id,
      name: customer.name,
      phone: customer.phone,
      due: sql<number>`sum(${sale.due})::int`,
      bills: sql<OpenBill[]>`json_agg(json_build_object('id', ${sale.id}, 'receiptNo', ${sale.receiptNo}, 'at', ${sale.createdAt}, 'total', ${sale.total}, 'due', ${sale.due}) order by ${sale.createdAt})`,
      oldest: sql<string>`min(${sale.createdAt})`,
      lastPaid,
    })
    .from(sale)
    .innerJoin(customer, eq(sale.customerId, customer.id))
    .where(and(eq(sale.shopId, shopId), gt(sale.due, 0)))
    .groupBy(customer.id)
    .orderBy(desc(sql`sum(${sale.due})`))
    .limit(5000);
  const now = Date.now();
  return rows.map((r) => ({
    ...r,
    bills: r.bills.map((b) => ({ ...b, at: new Date(b.at).toISOString() })),
    days: Math.floor((now - new Date(r.oldest).getTime()) / DAY),
    paidDays: r.lastPaid ? Math.floor((now - new Date(r.lastPaid).getTime()) / DAY) : null,
  }));
}

/** Money paid back in the last 30 days. */
export async function repaidRecently(shopId: string) {
  const [r] = await db
    .select({ amount: sql<number>`coalesce(sum(${payment.amount}), 0)::int`, count: sql<number>`count(distinct ${payment.repayId})::int` })
    .from(payment)
    .where(and(eq(payment.shopId, shopId), eq(payment.kind, "repay"), gte(payment.createdAt, sql`now() - interval '30 days'`)));
  return r;
}

/** Repayments, newest first — one row per repayment (it may cover several bills). */
export async function getRepayments(shopId: string, page: number) {
  const where = and(eq(payment.shopId, shopId), eq(payment.kind, "repay"));
  const [rows, [{ n }]] = await Promise.all([
    db
      .select({
        id: payment.repayId,
        at: sql<string>`min(${payment.createdAt})`,
        customerId: payment.customerId,
        name: sql<string | null>`max(${customer.name})`,
        method: sql<PaymentMethod>`min(${payment.method})`,
        amount: sql<number>`sum(${payment.amount})::int`,
        bills: sql<number>`count(*)::int`,
      })
      .from(payment)
      .leftJoin(customer, eq(payment.customerId, customer.id))
      .where(where)
      .groupBy(payment.repayId, payment.customerId)
      .orderBy(desc(sql`min(${payment.createdAt})`))
      .limit(REPAY_PAGE)
      .offset((page - 1) * REPAY_PAGE),
    db.select({ n: sql<number>`count(distinct ${payment.repayId})::int` }).from(payment).where(where),
  ]);
  return { rows: rows.map((r) => ({ ...r, at: new Date(r.at).toISOString() })), total: n, pages: Math.max(1, Math.ceil(n / REPAY_PAGE)) };
}
