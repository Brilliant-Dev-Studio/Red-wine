import { parseRange } from "@/lib/date-range";
import { json, section } from "@/lib/mobile";
import { getShopDashboard } from "@/lib/shop-dashboard-data";

export async function GET(request: Request) {
  const ctx = await section(request, "reports");
  if (ctx instanceof Response) return ctx;
  const range = parseRange(Object.fromEntries(new URL(request.url).searchParams));
  const {
    totals,
    stock,
    top,
    creditTotal,
    payments,
    trend,
    today,
    yesterday,
    previous,
    hours,
    recent,
    lowStock,
    debtorCount,
    overdueCount,
  } = await getShopDashboard(ctx.shop.id, range);
  const show = ctx.actor.perms.viewCost;
  return json({
    range,
    summary: { revenue: totals.revenue, orders: totals.orders, profit: show ? totals.profit : undefined, due: creditTotal },
    low: stock.low,
    payments,
    hours,
    lowStock,
    debtorCount,
    overdueCount,
    stock: { units: stock.units, value: show ? stock.value : undefined },
    today: { revenue: today.revenue, orders: today.orders, profit: show ? today.profit : undefined },
    yesterday: { revenue: yesterday.revenue },
    previous: { revenue: previous.revenue, orders: previous.orders, profit: show ? previous.profit : undefined },
    recent: recent.map(({ id, receiptNo, total, minutesAgo }) => ({ id, receiptNo, total, minutesAgo })),
    items: top.map(({ name, qty, revenue }) => ({ name, qty, revenue })),
    trend: trend.map(({ from, to, revenue, orders }) => ({ from, to, revenue, orders })),
  });
}
