import { adjustStockForShop } from "@/lib/adjust-stock";
import { getStock } from "@/lib/inventory-data";
import { body, json, section } from "@/lib/mobile";

export async function GET(request: Request) {
  const ctx = await section(request, "inventory");
  if (ctx instanceof Response) return ctx;
  const rows = await getStock(ctx.shop.id);
  return json(
    rows.map(({ key, itemId, variantId, name, variant, category, imageUrl, units, stock, lowAt, unit, price, cost }) => ({
      key,
      itemId,
      variantId,
      category,
      imageUrl,
      units,
      name: variant ? name + " · " + variant : name,
      stock,
      lowAt,
      unit,
      price,
      cost: ctx.actor.perms.viewCost ? cost : undefined,
    }))
  );
}

export async function POST(request: Request) {
  const ctx = await section(request, "inventory");
  if (ctx instanceof Response) return ctx;
  const data = await body(request);
  if (
    !data ||
    data.shopId !== ctx.shop.id ||
    !["in", "out", "count"].includes(data.mode) ||
    typeof data.itemId !== "string" ||
    typeof data.note !== "string" ||
    (data.variantId !== null && typeof data.variantId !== "string")
  )
    return json({ error: "စာရင်းပြန်စစ်ပါ။" }, 400);
  const result = await adjustStockForShop(ctx.shop, ctx.actor, data);
  return json(result, result.ok ? 200 : 409);
}
