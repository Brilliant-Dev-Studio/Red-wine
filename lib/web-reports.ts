import "server-only";
import { previousRange, type DateRange } from "./date-range";
import { ledger, netTrend } from "./dashboard-finance";
import { emptyTotals, netSales, operationReport, periodTotals, type ReportAccess } from "./operations-report";
import { getReports, getShopsSummary, hideCost } from "./reports-data";
import { getOpenCredit } from "./shop-dashboard-data";
import { db } from "./db";
import { catalogItem } from "./db/schema";
import { and, eq, sql } from "drizzle-orm";

// Keep the original sales queries unadjusted for Excel, which applies its own
// adjustments. Only this projection is passed to the interactive web report.
export async function webReports(shopId: string, shops: Parameters<typeof getShopsSummary>[0], range: DateRange, access: ReportAccess, cost: boolean) {
  const branches = access.owner && shops.length > 1 ? shops : [];
  const [raw, ops, prev, family, branchOps, credit, [stock]] = await Promise.all([
    getReports(shopId, range),
    operationReport(shopId, range, access),
    periodTotals([shopId], previousRange(range)),
    getShopsSummary(branches, range),
    periodTotals(branches.map(s => s.id), range),
    branches.length ? [] : getOpenCredit(shopId),
    db.select({
      value: sql<number>`coalesce(sum(${catalogItem.stock}::bigint * ${catalogItem.cost}),0)`.mapWith(Number),
      units: sql<number>`coalesce(sum(${catalogItem.stock}),0)`.mapWith(Number),
    }).from(catalogItem).where(and(eq(catalogItem.shopId, shopId), eq(catalogItem.kind, "product"))),
  ]);
  const visible = cost ? raw : hideCost(raw);
  const project = <T extends { revenue: number; profit: number; orders: number }>(row: T, t = emptyTotals()) => {
    const net = netSales(row, t);
    return {
      ...row, revenue: net.revenue, profit: cost ? net.profit : 0,
      grossProfit: cost ? net.gross : 0, expenses: cost ? t.expenses : 0,
      margin: cost ? net.margin : null, refunds: t.refunds, extra: t.extra,
    };
  };
  const data = {
    ...visible,
    summary: project(visible.summary, ops.total),
    previous: project(visible.previous, prev.get(shopId)),
    days: visible.days.map(day => project(day, ops.days.get(day.day))),
    trend: netTrend(visible.trend, ops, cost),
  };
  return {
    data, ops, stock,
    credit: family.find(r => r.id === shopId)?.owing ?? credit.reduce((sum, row) => sum + row.owed, 0),
    family: family.map(row => project(row, branchOps.get(row.id))).sort((a,b) => b.revenue - a.revenue),
    finance: { ...ledger(raw.payments, ops), drawerReceipts: raw.drawerReceipts },
  };
}
export type WebReports = Awaited<ReturnType<typeof webReports>>["data"];
