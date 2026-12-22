import "server-only";
import { addDays, previousRange, todayYmd, type DateRange } from "./date-range";
import { emptyTotals, netSales, operationReport, paymentFlow, periodTotals, type ReportAccess } from "./operations-report";
import { getShopDashboard } from "./shop-dashboard-data";

export async function dashboardFinance(shopId: string, range: DateRange, access: ReportAccess, cost: boolean, now = Date.now()) {
  const today = todayYmd(now);
  const yesterday = addDays(today, -1);
  const [d, ops, previous, current, prior] = await Promise.all([
    getShopDashboard(shopId, range, now),
    operationReport(shopId, range, access),
    periodTotals([shopId], previousRange(range)),
    today >= range.from && today <= range.to ? null : periodTotals([shopId], { from: today, to: today }),
    // The hero compares only the portion of yesterday through this time in Yangon.
    periodTotals([shopId], { from: yesterday, to: yesterday }, new Date(now - 86_400_000)),
  ]);
  const trend = d.trend.map((b) => {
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
  const categories = new Map<string, number>();
  for (const row of ops.expenses) {
    const key = row.category || "အခြား";
    categories.set(key, (categories.get(key) ?? 0) + row.amount);
  }
  const methods = d.payments.map(p => ({ method: p.method, ...paymentFlow(p.amount, ops.methods.get(p.method)) }));
  return {
    ...d, ops, trend, methods,
    flow: paymentFlow(d.payments.reduce((sum, p) => sum + p.amount, 0), ops.total),
    categories: Array.from(categories, ([label, amount]) => ({ label, amount })).sort((a,b) => b.amount - a.amount),
    totals: netSales(d.totals, ops.total),
    previous: netSales(d.previous, previous.get(shopId)),
    today: netSales(d.today, current?.get(shopId) ?? ops.days.get(today)),
    yesterday: netSales(d.yesterday, prior.get(shopId)),
  };
}
