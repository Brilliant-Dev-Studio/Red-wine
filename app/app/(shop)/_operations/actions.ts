"use server";
import { findInvoices } from "./invoices";
import { shopSettings } from "@/lib/shop-settings";
import { requireShop, refreshShop } from "@/lib/session";
import { OperationError, postOperation } from "@/lib/operations-store";
import type { RequestData } from "@/lib/operations";

export async function submitEntry(data: RequestData) {
  const kind = data.op.kind;
  const { shop, actor } = await requireShop(
    kind === "open" || kind === "close" ? {} : kind === "refund" ? { perm: "refund" } : { need: "owner" }
  );
  if (!shopSettings(shop.settings).methods.some((method) => method === data.method)) return "ငွေပေးချေမှု ပြန်ရွေးပါ။";
  try {
    await postOperation(shop.id, { ...actor, owner: actor.kind === "owner" }, data);
  } catch (e) {
    if (e instanceof OperationError) return e.message;
    if ((e as { cause?: { code: string } })?.cause?.code === "23505") return "ဘောင်ချာနံပါတ် သို့မဟုတ် မှတ်တမ်း ထပ်နေပါသည်။";
    console.error("Operation failed", (e as { cause?: { code: string } })?.cause?.code);
    return "မသိမ်းနိုင်ပါ။ မှတ်တမ်းကို ပြန်စစ်ပါ။";
  }
  refreshShop();
  return "";
}

export async function suggestInvoices(text: string, shopId: string) {
  const { shop } = await requireShop({ perm: "refund" });
  if (shop.id !== shopId || typeof text !== "string") return [];
  const rows = await findInvoices(shop.id, text.trim().slice(0,100).replace(/^#/, ""));
  return rows.slice(0,6);
}
