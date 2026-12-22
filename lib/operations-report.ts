import { and, asc, eq, gte, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "./db";
import { entry, shift, supplier } from "./db/schema";
import { addDays, startOf, todayYmd, type DateRange } from "./date-range";
import { expected } from "./operations";

export type ReportAccess = { owner: boolean; actorId: string; refund: boolean };
type Period = Pick<DateRange, "from" | "to">;
type RecordRow = typeof entry.$inferSelect;
export const invoiceNo = (e: RecordRow) => e.reference || (e.invoiceId ?? e.id).slice(0, 8);
export const emptyTotals = () => ({ purchases: 0, paid: 0, settlements: 0, expenses: 0, refunds: 0, extra: 0, profit: 0, cash: 0 });
type Totals = ReturnType<typeof emptyTotals>;
function accumulate(t: Totals, e: RecordRow) {
  if (e.kind === "purchase") {
    t.purchases += e.amount;
    t.paid += e.paid;
  }
  if (e.kind === "settlement") t.settlements += e.paid;
  if (e.kind === "expense") t.expenses += e.amount;
  if (e.kind === "refund") {
    t.refunds += Math.max(0, e.amount);
    t.extra += Math.max(0, -e.amount);
  }
  t.profit += e.profitDelta;
  t.cash += e.cash;
}
export const afterReturns = (sales: number, t: Totals) => sales - t.refunds + t.extra;
export const netFlow = (received: number, t: Totals) => afterReturns(received, t) - t.paid - t.settlements - t.expenses;

export function netSales(sales: { revenue: number; profit: number; orders: number }, t = emptyTotals()) {
  const revenue = afterReturns(sales.revenue, t);
  const profit = sales.profit + t.profit;
  return {
    orders: sales.orders, revenue, profit,
    gross: profit + t.expenses,
    margin: revenue > 0 ? Math.round(profit / revenue * 100) : null,
  };
}

export function paymentFlow(received: number, t = emptyTotals()) {
  return {
    incoming: received + t.extra,
    outgoing: t.refunds + t.paid + t.settlements + t.expenses,
    net: netFlow(received, t),
  };
}

// Aggregate separately for comparison periods and the owner's other branches.
export async function periodTotals(ids: string[], range: Period, end = startOf(addDays(range.to, 1))) {
  const totals = new Map<string, Totals>();
  if (!ids.length) return totals;
  const rows = await db
    .select({
      shopId: entry.shopId,
      purchases: sql<number>`coalesce(sum(${entry.amount}) filter(where ${entry.kind}='purchase'),0)`.mapWith(Number),
      paid: sql<number>`coalesce(sum(${entry.paid}) filter(where ${entry.kind}='purchase'),0)`.mapWith(Number),
      settlements: sql<number>`coalesce(sum(${entry.paid}) filter(where ${entry.kind}='settlement'),0)`.mapWith(Number),
      expenses: sql<number>`coalesce(sum(${entry.amount}) filter(where ${entry.kind}='expense'),0)`.mapWith(Number),
      refunds: sql<number>`coalesce(sum(greatest(${entry.amount},0)) filter(where ${entry.kind}='refund'),0)`.mapWith(Number),
      extra: sql<number>`coalesce(sum(greatest(-${entry.amount},0)) filter(where ${entry.kind}='refund'),0)`.mapWith(Number),
      profit: sql<number>`sum(${entry.profitDelta})`.mapWith(Number),
      cash: sql<number>`sum(${entry.cash})`.mapWith(Number),
    })
    .from(entry)
    .where(and(inArray(entry.shopId, ids), gte(entry.createdAt, startOf(range.from)), lt(entry.createdAt, end)))
    .groupBy(entry.shopId);
  for (const r of rows) totals.set(r.shopId, r);
  return totals;
}
export function supplierInvoices(shopId: string, end: Date) {
  return db
    .select({
      id: entry.supplierId,
      invoice: sql<string>`coalesce(${entry.invoiceId},${entry.id})`,
      balance: sql<number>`sum(case when ${entry.kind}='purchase' then ${entry.amount} else 0 end - ${entry.paid})`.mapWith(Number),
      due: sql<string | null>`max(${entry.dueOn})`,
    })
    .from(entry)
    .where(and(eq(entry.shopId, shopId), inArray(entry.kind, ["purchase", "settlement"]), lt(entry.createdAt, end)))
    .groupBy(entry.supplierId, sql`coalesce(${entry.invoiceId},${entry.id})`);
}

export type OperationReport = Awaited<ReturnType<typeof operationReport>>;
export async function operationReport(shopId: string, range: Period, access: ReportAccess) {
  const start = startOf(range.from),
    end = startOf(addDays(range.to, 1));
  const [rows, vendors, debts, drawers] = await Promise.all([
    db
      .select()
      .from(entry)
      .where(and(eq(entry.shopId, shopId), gte(entry.createdAt, start), lt(entry.createdAt, end)))
      .orderBy(asc(entry.createdAt)),
    access.owner
      ? db
          .select()
          .from(supplier)
          .where(and(eq(supplier.shopId, shopId), lt(supplier.createdAt, end)))
          .orderBy(asc(supplier.name))
      : [],
    // Include earlier invoices and payments, excluding everything after the cutoff.
    access.owner ? supplierInvoices(shopId, end) : [],
    db
      .select()
      .from(shift)
      .where(
        and(
          eq(shift.shopId, shopId),
          lt(shift.createdAt, end),
          or(isNull(shift.closedAt), gte(shift.closedAt, start)),
          access.owner ? undefined : eq(shift.actorId, access.actorId)
        )
      )
      .orderBy(asc(shift.createdAt)),
  ]);
  const total = emptyTotals(),
    days = new Map<string, Totals>(),
    methods = new Map<string, Totals>();
  const suppliers = vendors.map((v) => ({ ...v, balance: 0, overdue: 0, due: "", purchased: 0, paid: 0, settled: 0 }));
  const index = new Map(suppliers.map((v) => [v.id, v]));
  const balances = new Map<string, number>();
  for (const d of debts) {
    balances.set(d.invoice, d.balance);
    const v = index.get(d.id ?? "");
    if (!v) continue;
    v.balance += d.balance;
    if (d.balance > 0 && d.due) {
      if (!v.due || v.due > d.due) v.due = d.due;
      if (d.due < range.to) v.overdue += d.balance;
    }
  }
  const group = (map: Map<string, Totals>, key: string, e: RecordRow) => {
    const t = map.get(key) ?? emptyTotals();
    accumulate(t, e);
    map.set(key, t);
  };
  for (const e of rows) {
    accumulate(total, e);
    group(days, todayYmd(e.createdAt.getTime()), e);
    group(methods, e.method, e);
    const v = index.get(e.supplierId ?? "");
    if (v && e.kind === "purchase") {
      v.purchased += e.amount;
      v.paid += e.paid;
    }
    if (v && e.kind === "settlement") v.settled += e.paid;
  }
  const shifts = drawers.map((d) => {
    // A shift closed on a later day was still open on the report date.
    const closed = d.closedAt && d.closedAt < end;
    const target = closed && d.totals ? expected(d.opening, d.totals) : null;
    return {
      by: d.by,
      opened: d.createdAt,
      opening: d.opening,
      closed: closed ? d.closedAt : null,
      closer: closed ? d.closedBy : null,
      counted: closed ? d.counted : null,
      totals: closed ? d.totals : null,
      target,
      difference: target !== null && d.counted !== null ? d.counted - target : null,
      note: closed ? d.note : null,
    };
  });
  return {
    total,
    days,
    methods,
    suppliers,
    shifts,
    owner: access.owner,
    canRefund: access.owner || access.refund,
    purchases: access.owner
      ? rows
          .filter((e) => e.kind === "purchase" || e.kind === "settlement")
          .map((e) => ({ ...e, vendor: index.get(e.supplierId ?? "")?.name ?? "—", balance: balances.get(e.id) ?? 0 }))
      : [],
    expenses: access.owner ? rows.filter((e) => e.kind === "expense") : [],
    returns: access.owner || access.refund ? rows.filter((e) => e.kind === "refund") : [],
  };
}
