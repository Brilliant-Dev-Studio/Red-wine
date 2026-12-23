import { webReports } from "@/lib/web-reports";
import { shopMoney } from "@/lib/shop-settings";
import { parseRange, presetLabel } from "@/lib/date-range";
import { json, section } from "@/lib/mobile";
import { familyOf } from "@/lib/transfers-data";
import { getReports, hideCost, getShopsSummary } from "@/lib/reports-data";

export async function GET(request: Request) {
  const ctx = await section(request, "reports");
  if (ctx instanceof Response) return ctx;
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const range = parseRange(params.range || params.from ? params : { range: "month" });
  if (params.format !== "xlsx") {
    const owner = ctx.actor.kind === "owner",
      showCost = ctx.actor.perms.viewCost;
    const { data, ops, family, finance } = await webReports(
      ctx.shop.id,
      owner ? (await familyOf(ctx.shop)).filter((x) => !x.suspended) : [],
      range,
      { owner, actorId: ctx.actor.id, refund: ctx.actor.perms.refund },
      showCost
    );
    return json({
      ...data,
      range,
      showCost,
      branches: family,
      finance: {
        refunds: ops.total.refunds,
        extra: ops.total.extra,
        expenses: showCost ? ops.total.expenses : undefined,
        ...(owner
          ? { purchases: ops.total.purchases, paid: ops.total.paid + ops.total.settlements, net: finance.flow.net }
          : {}),
      },
    });
  }
  const [data, branches] = await Promise.all([
    getReports(ctx.shop.id, range),
    ctx.actor.kind === "owner"
      ? familyOf(ctx.shop).then((f) =>
          getShopsSummary(
            f.filter((x) => !x.suspended),
            range
          )
        )
      : [],
  ]);
  const showCost = ctx.actor.perms.viewCost;
  const visible = showCost ? data : hideCost(data);
  if (params.format === "xlsx") {
    const { reportsWorkbook } = await import("@/lib/reports-xlsx");
    const file = await reportsWorkbook(visible, shopMoney(ctx.shop), {
      shopId: ctx.shop.id,
      access: { owner: ctx.actor.kind === "owner", actorId: ctx.actor.id, refund: ctx.actor.perms.refund },
      shop: ctx.shop.name,
      period: presetLabel[range.preset],
      from: range.from,
      to: range.to,
      by: ctx.actor.name,
      showCost,
      branches,
    });
    return json({ base64: Buffer.from(file).toString("base64") });
  }
  return json({ ...visible, branches, range, showCost });
}
