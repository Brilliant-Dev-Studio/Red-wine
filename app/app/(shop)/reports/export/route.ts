import { parseRange, presetLabel } from "@/lib/date-range";
import { getReports, getShopsSummary, hideCost } from "@/lib/reports-data";
import { reportsWorkbook } from "@/lib/reports-xlsx";
import { has, requireShop } from "@/lib/session";
import { shopMoney } from "@/lib/shop-settings";

/** The reports page for ?range= / ?from=&to= as an .xlsx download. Needs the "reports" permission. */
export async function GET(req: Request) {
  const { shop, actor, shops } = await requireShop({ perm: "reports" });
  const sp = new URL(req.url).searchParams;
  const q = { range: sp.get("range") ?? undefined, from: sp.get("from") ?? undefined, to: sp.get("to") ?? undefined };
  const range = parseRange(q.range || q.from ? q : { range: "month" });
  const showCost = has(actor, "viewCost");
  const [raw, branches] = await Promise.all([getReports(shop.id, range), actor.kind === "owner" ? getShopsSummary(shops, range) : []]);

  const body = await reportsWorkbook(showCost ? raw : hideCost(raw), shopMoney(shop), {
    shopId: shop.id,
    access: { owner: actor.kind === "owner", actorId: actor.id, refund: actor.perms.refund },
    shop: shop.name,
    period: range.preset === "custom" ? "ရက်ရွေး" : presetLabel[range.preset],
    from: range.from,
    to: range.to,
    by: actor.name,
    showCost,
    branches,
  });

  return new Response(new Uint8Array(body), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="easypos-report-${range.from}_${range.to}.xlsx"`,
      "cache-control": "private, no-store",
    },
  });
}
