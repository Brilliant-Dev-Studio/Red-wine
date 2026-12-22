import "server-only";
import { addDays, startOf, previousRange, todayYmd, type DateRange } from "./date-range";
import { supplierInvoices, emptyTotals, netSales, operationReport, paymentFlow, periodTotals, type OperationReport, type ReportAccess } from "./operations-report";
import { getShopDashboard } from "./shop-dashboard-data";

export async function dashboardFinance(shopId: string, range: DateRange, access: ReportAccess, cost: boolean, now = Date.now()) {
  const today = todayYmd(now);
  const yesterday = addDays(today, -1);
  const [d, ops, previous, current, prior, invoices] = await Promise.all([
    getShopDashboard(shopId, range, now),
    operationReport(shopId, range, access),
    periodTotals([shopId], previousRange(range)),
    today >= range.from && today <= range.to ? null : periodTotals([shopId], { from: today, to: today }),
    // The hero compares only the portion of yesterday through this time in Yangon.
    periodTotals([shopId], { from: yesterday, to: yesterday }, new Date(now - 86_400_000)),
    access.owner && range.to !== today ? supplierInvoices(shopId, startOf(addDays(today, 1))) : null,
  ]);
  // Alerts always use today's open invoices, even while viewing a historical period.
  const due = new Map<string, string>();
  for (const row of invoices ?? ops.suppliers) {
    if (row.id && row.balance > 0 && row.due && row.due <= today && row.due < (due.get(row.id) ?? "9999")) {
      due.set(row.id, row.due);
    }
  }
  const overdueVendors = [...due.values()].filter(day => day < today).length;
  return {
    overdueVendors, dueToday: due.size - overdueVendors,
    ...d, ops, ...ledger(d.payments, ops), trend: netTrend(d.trend, ops, cost),
    totals: netSales(d.totals, ops.total),
    previous: netSales(d.previous, previous.get(shopId)),
    today: netSales(d.today, current?.get(shopId) ?? ops.days.get(today)),
    yesterday: netSales(d.yesterday, prior.get(shopId)),
  };
}

export function netTrend(buckets: import("./shop-dashboard-data").TrendBucket[], ops: OperationReport, cost: boolean) {
  return buckets.map((b) => {
    const totals = emptyTotals();
    for (let day = b.from; day <= b.to; day = addDays(day, 1)) {
      const t = ops.days.get(day);
      if (!t) continue;
      totals.profit += t.profit;
      totals.expenses += t.expenses;
      totals.refunds += t.refunds;
      totals.extra += t.extra;
    }
    const net = netSales(b, totals);
    // Only these plain fields cross the client chart boundary.
    return { from: b.from, to: b.to, revenue: net.revenue, orders: b.orders,
      profit: cost ? net.profit : 0, gross: cost ? net.gross : 0 };
  });
}

export function ledger(payments: { method: import("./db/schema").PaymentMethod; amount: number }[], ops: OperationReport) {
  const categories = new Map<string, number>();
  for (const row of ops.expenses) {
    const key = row.category || "အခြား";
    categories.set(key, (categories.get(key) ?? 0) + row.amount);
  }
  const methods = payments.map(p => ({ method: p.method, ...paymentFlow(p.amount, ops.methods.get(p.method)) }));
  return {
    methods,
    flow: paymentFlow(payments.reduce((sum, p) => sum + p.amount, 0), ops.total),
    categories: Array.from(categories, ([label, amount]) => ({ label, amount })).sort((a,b) => b.amount - a.amount),
  };
}
