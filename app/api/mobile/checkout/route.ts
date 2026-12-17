import { shopSettings } from "@/lib/shop-settings";
import { createHash } from "node:crypto";
import { recordSale, type CartLine } from "@/lib/checkout";
import { body, json, mobileShop } from "@/lib/mobile";

export async function POST(request: Request) {
  const ctx = await mobileShop(request);
  if (ctx instanceof Response) return ctx;
  const data = await body(request);
  const invalid = () => json({ error: "ဘေလ်ပြန်စစ်ပါ။" }, 400);
  if (
    data?.shopId !== ctx.shop.id ||
    typeof data.bill !== "string" ||
    !/^[a-f0-9-]{36}$/.test(data.bill) ||
    !Array.isArray(data.lines) ||
    !data.lines.length ||
    data.lines.length > 300
  )
    return invalid();
  const lines: CartLine[] = [];
  for (const line of data.lines) {
    if (
      typeof line?.itemId !== "string" ||
      !line.itemId ||
      line.itemId.length > 100 ||
      (line.variantId !== null && (typeof line.variantId !== "string" || !line.variantId || line.variantId.length > 100)) ||
      !Number.isInteger(line.qty) ||
      line.qty < 1 ||
      line.qty > 100000
    )
      return invalid();
    lines.push({
      itemId: line.itemId,
      variantId: line.variantId,
      qty: line.qty,
      unitId: typeof line.unitId === "string" ? line.unitId : null,
    });
  }
  // Same bill on a network retry must not decrement stock twice.
  const id = createHash("sha256")
    .update(JSON.stringify([ctx.shop.id, data.bill]))
    .digest("hex");
  const method = data.method ?? "cash";
  if (!shopSettings(ctx.shop.settings).methods.includes(method) || (data.extras && !Array.isArray(data.extras))) return invalid();
  if (data.fx) {
    const current = shopSettings(ctx.shop.settings).fx.find((r) => !r.off && r.code === data.fx.code);
    if (!current || current.rate !== data.fx.rate) return json({ error: "ပေါက်ဈေး ပြောင်းသွားပါပြီ။ ပြန်စစ်ပါ။" }, 409);
  }
  if (data.newCustomer && (typeof data.newCustomer.name !== "string" || typeof data.newCustomer.phone !== "string" || data.customerId))
    return invalid();
  const result = await recordSale(
    ctx,
    {
      lines,
      method,
      fx: data.fx ? { code: data.fx.code, amount: data.fx.amount } : null,
      paid: data.paid ?? data.total,
      discount: data.discount ?? 0,
      newCustomer: data.newCustomer ? { name: data.newCustomer.name, phone: data.newCustomer.phone } : null,
      tip: data.tip ?? 0,
      tipStaffId: typeof data.tipStaffId === "string" ? data.tipStaffId : null,
      customerId: typeof data.customerId === "string" ? data.customerId : null,
      note: typeof data.note === "string" ? data.note : "",
      extras: data.extras,
      pendingId: typeof data.pendingId === "string" ? data.pendingId : null,
    },
    { id, currency: data.currency, expected: data.total }
  );
  return json(result, result.ok ? 201 : 409);
}
