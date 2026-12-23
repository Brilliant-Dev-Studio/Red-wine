import { parseRange } from "@/lib/date-range";
import { json, section } from "@/lib/mobile";
import { dashboardFinance } from "@/lib/dashboard-finance";

export async function GET(request: Request) {
  const ctx = await section(request, "reports");
  if (ctx instanceof Response) return ctx;
  const range = parseRange(Object.fromEntries(new URL(request.url).searchParams));
  const show = ctx.actor.perms.viewCost;
  const {
    ops,
    overdueVendors,
    dueToday,
    flow,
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
  } = await dashboardFinance(
    ctx.shop.id,
    range,
    { owner: ctx.actor.kind === "owner", actorId: ctx.actor.id, refund: ctx.actor.perms.refund },
    show
  );
  return json({
    range,
    overdueVendors,
    dueToday,
    finance: {
      refunds: ops.total.refunds,
      extra: ops.total.extra,
      expenses: show ? ops.total.expenses : undefined,
      ...(ctx.actor.kind === "owner"
        ? { purchases: ops.total.purchases, paid: ops.total.paid + ops.total.settlements, net: flow.net }
        : {}),
    },
    summary: {
      revenue: totals.revenue,
      orders: totals.orders,
      profit: show ? totals.profit : undefined,
      due: creditTotal,
    },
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
