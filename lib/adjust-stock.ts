import "server-only";

import { and, eq, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import { catalogItem, ERROR_REASONS, itemVariant, stockMove } from "@/lib/db/schema";
import { has, type Actor } from "@/lib/session";
import { MODE_REASONS, type StockMode } from "@/app/app/(shop)/inventory/reasons";

export type AdjustInput = {
  itemId: string;
  variantId: string | null;
  mode: StockMode;
  /** Base units: how many came in / went out, or the counted total. */
  qty: number;
  reason: string;
  note: string;
  /** Buying cost per base unit (purchases only); also becomes the item's cost. */
  unitCost: number | null;
};
export type AdjustResult = { ok: true; after: number } | { ok: false; error: string };

const isInt = (n: unknown, min: number, max: number) => typeof n === "number" && Number.isInteger(n) && n >= min && n <= max;

class StockError extends Error {}

/** Stock in / out / stock-take for one item or variant, with a history row. */
export async function adjustStockForShop(shop: { id: string }, actor: Actor, input: AdjustInput): Promise<AdjustResult> {
  const reasons = MODE_REASONS[input.mode];
  if (!reasons) return { ok: false, error: "မှားနေပါတယ်။" };
  const reason = reasons.find((r) => r === input.reason);
  if (!reason) return { ok: false, error: "အကြောင်းရင်း ရွေးပါ။" };
  if (!isInt(input.qty, input.mode === "count" ? 0 : 1, 10_000_000)) return { ok: false, error: "အရေအတွက် မှန်အောင် ထည့်ပါ။" };
  // Staff who may not see costs may not set them either.
  const unitCost = input.mode === "in" && reason === "purchase" && has(actor, "viewCost") ? input.unitCost : null;
  if (unitCost !== null && !isInt(unitCost, 0, 100_000_000)) return { ok: false, error: "ဝယ်ဈေး မှန်အောင် ထည့်ပါ။" };
  const note = input.note.trim().slice(0, 200) || null;

  try {
    const after = await db.transaction(async (tx) => {
      const [item] = await tx
        .select({
          id: catalogItem.id,
          stock: catalogItem.stock,
          kind: catalogItem.kind,
          options: catalogItem.options,
          cost: catalogItem.cost,
        })
        .from(catalogItem)
        .where(and(eq(catalogItem.id, input.itemId), eq(catalogItem.shopId, shop.id)))
        .for("update");
      if (!item || item.kind !== "product") throw new StockError("ပစ္စည်း မတွေ့ပါ။");

      let cur: number;
      if (input.variantId) {
        const [v] = await tx
          .select({ stock: itemVariant.stock })
          .from(itemVariant)
          .where(and(eq(itemVariant.id, input.variantId), eq(itemVariant.itemId, item.id)))
          .for("update");
        if (!v) throw new StockError("Variant မတွေ့ပါ။");
        cur = v.stock;
      } else {
        if (item.options.length) throw new StockError("Variant ရွေးပါ။");
        cur = item.stock ?? 0;
      }

      const next = input.mode === "in" ? cur + input.qty : input.mode === "out" ? cur - input.qty : input.qty;
      if (next < 0) throw new StockError(`လက်ကျန် ${cur} ပဲ ရှိပါတယ်။`);
      const change = next - cur;

      if (input.variantId) {
        await tx.update(itemVariant).set({ stock: next }).where(eq(itemVariant.id, input.variantId));
        await tx
          .update(catalogItem)
          .set({ stock: sql`coalesce(${catalogItem.stock}, 0) + ${change}`, ...(unitCost !== null ? { cost: unitCost } : {}) })
          .where(eq(catalogItem.id, item.id));
      } else {
        await tx
          .update(catalogItem)
          .set({ stock: next, ...(unitCost !== null ? { cost: unitCost } : {}) })
          .where(eq(catalogItem.id, item.id));
      }
      // Error write-offs keep the buying cost of the day, so the loss stays right after prices change.
      const lossCost = (ERROR_REASONS as readonly string[]).includes(reason) ? item.cost : null;
      await tx
        .insert(stockMove)
        .values({
          shopId: shop.id,
          itemId: item.id,
          variantId: input.variantId,
          change,
          after: next,
          reason,
          unitCost: unitCost ?? lossCost,
          note,
        });
      return next;
    });

    return { ok: true, after };
  } catch (e) {
    if (e instanceof StockError) return { ok: false, error: e.message };
    console.error("adjustStock", e);
    return { ok: false, error: "မသိမ်းနိုင်ပါ။ ထပ်စမ်းကြည့်ပါ။" };
  }
}
