import { listCustomers } from "@/lib/customers-data";
import { body, json, section } from "@/lib/mobile";
import { saveCustomerForShop } from "@/lib/save-customer";

export async function GET(request: Request) {
  const ctx = await section(request, "customers");
  if (ctx instanceof Response) return ctx;
  return json(await listCustomers(ctx.shop.id));
}

export async function POST(request: Request) {
  const ctx = await section(request, "customers");
  if (ctx instanceof Response) return ctx;
  const data = await body(request);
  if (
    !data ||
    data.shopId !== ctx.shop.id ||
    (data.id !== undefined && typeof data.id !== "string") ||
    ["name", "phone", "address", "note"].some((k) => typeof data[k] !== "string")
  ) {
    return json({ error: "ဖောက်သည်အချက်အလက် ပြန်စစ်ပါ။" }, 400);
  }
  const result = await saveCustomerForShop(ctx.shop, data);
  return json(result, result.ok ? 200 : 409);
}
