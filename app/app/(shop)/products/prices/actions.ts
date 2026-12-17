"use server";

import { and, eq, inArray } from "drizzle-orm";
import { refreshShop as refresh } from "@/lib/session";
import { db } from "@/lib/db";
import { catalogItem, itemUnit, itemVariant } from "@/lib/db/schema";
import { recordPriceChanges, snapshotPrices } from "@/lib/price-history";
import { has, requireShop } from "@/lib/session";

/** One changed line: "itemId:" (the item), "itemId:v<variantId>" or "itemId:u<unitId>". */
export type PriceEdit = { key: string; price?: number; cost?: number };

const isMoney = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 1_000_000_000;

/** Save many selling prices / buying costs at once and write the price history. */
export async function savePrices(edits: PriceEdit[]): Promise<{ ok: true; changed: number } | { ok: false; error: string }> {
  const { shop, actor } = await requireShop({ perm: "catalog" });
  const canCost = has(actor, "viewCost");
  const list = (edits ?? []).slice(0, 2000);
  if (!list.length) return { ok: true, changed: 0 };
  if (list.some((e) => (e.price !== undefined && !isMoney(e.price)) || (e.cost !== undefined && !isMoney(e.cost)))) return { ok: false, error: "ဈေးနှုန်း မှန်အောင် ထည့်ပါ (၀ နဲ့ အထက်)။" };
  if (!canCost && list.some((e) => e.cost !== undefined)) return { ok: false, error: "ဝယ်ရင်း ပြင်ခွင့် မရှိပါ။" };

  const parsed = list.map((e) => {
    const [itemId, sub = ""] = String(e.key).split(":");
    return { ...e, itemId, kind: sub[0] === "v" ? "v" : sub[0] === "u" ? "u" : "i", id: sub.slice(1) };
  });
  const itemIds = [...new Set(parsed.map((p) => p.itemId))];

  const changed = await db.transaction(async (tx) => {
    const own = await tx.select({ id: catalogItem.id }).from(catalogItem).where(and(eq(catalogItem.shopId, shop.id), inArray(catalogItem.id, itemIds)));
    const ok = new Set(own.map((o) => o.id));
    const ids = itemIds.filter((i) => ok.has(i));
    const before = await snapshotPrices(tx, ids);
    for (const p of parsed) {
      if (!ok.has(p.itemId)) continue;
      if (p.kind === "i") {
        const set = { ...(p.price !== undefined ? { price: p.price } : {}), ...(p.cost !== undefined ? { cost: p.cost } : {}) };
        if (Object.keys(set).length) await tx.update(catalogItem).set(set).where(eq(catalogItem.id, p.itemId));
      } else if (p.kind === "v" && p.price !== undefined) {
        await tx.update(itemVariant).set({ price: p.price }).where(and(eq(itemVariant.id, p.id), eq(itemVariant.itemId, p.itemId)));
      } else if (p.kind === "u" && p.price !== undefined) {
        await tx.update(itemUnit).set({ price: p.price }).where(and(eq(itemUnit.id, p.id), eq(itemUnit.itemId, p.itemId)));
      }
    }
    return recordPriceChanges(tx, shop.id, before, await snapshotPrices(tx, ids), actor.name);
  });
  refresh();
  return { ok: true, changed };
}
