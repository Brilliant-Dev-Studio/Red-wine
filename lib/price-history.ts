import "server-only";
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "./db";
import { catalogItem, itemUnit, itemVariant, priceChange } from "./db/schema";

/*
 * Price history: snapshot an item's prices before a save, compare after,
 * and write one price_change row per line whose price (or cost) moved.
 * Used by the product form and the bulk price page.
 */

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type PriceSnap = Map<string, { label: string; price: number; cost: number | null; variantId: string | null; unitId: string | null }>;

/** Current prices of these items: the item itself, each variant (its own or the item's price) and each pack unit. */
export async function snapshotPrices(tx: Tx, itemIds: string[]): Promise<Map<string, PriceSnap>> {
  const out = new Map<string, PriceSnap>();
  if (!itemIds.length) return out;
  // One after another: queries on a transaction's single connection must not overlap.
  const items = await tx.select({ id: catalogItem.id, name: catalogItem.name, price: catalogItem.price, cost: catalogItem.cost }).from(catalogItem).where(inArray(catalogItem.id, itemIds));
  const variants = await tx.select({ id: itemVariant.id, itemId: itemVariant.itemId, values: itemVariant.values, price: itemVariant.price }).from(itemVariant).where(inArray(itemVariant.itemId, itemIds));
  const units = await tx.select({ id: itemUnit.id, itemId: itemUnit.itemId, name: itemUnit.name, price: itemUnit.price }).from(itemUnit).where(inArray(itemUnit.itemId, itemIds));
  for (const it of items) {
    const m: PriceSnap = new Map();
    m.set("", { label: it.name, price: it.price, cost: it.cost, variantId: null, unitId: null });
    for (const v of variants.filter((x) => x.itemId === it.id)) m.set(`v${v.id}`, { label: `${it.name} · ${v.values.join(" / ")}`, price: v.price ?? it.price, cost: null, variantId: v.id, unitId: null });
    for (const u of units.filter((x) => x.itemId === it.id)) m.set(`u${u.id}`, { label: `${it.name} · ${u.name}`, price: u.price, cost: null, variantId: null, unitId: u.id });
    out.set(it.id, m);
  }
  return out;
}

/** Compare two snapshots and record what changed. Returns how many rows were written. */
export async function recordPriceChanges(tx: Tx, shopId: string, before: Map<string, PriceSnap>, after: Map<string, PriceSnap>, by: string | null) {
  const rows: (typeof priceChange.$inferInsert)[] = [];
  for (const [itemId, was] of before) {
    const now = after.get(itemId);
    if (!now) continue;
    for (const [key, a] of was) {
      const b = now.get(key);
      if (!b) continue;
      const base = { shopId, itemId, variantId: a.variantId, unitId: a.unitId, label: b.label, by };
      if (a.price !== b.price) rows.push({ ...base, field: "price", before: a.price, after: b.price });
      if (a.cost !== null && b.cost !== null && a.cost !== b.cost) rows.push({ ...base, field: "cost", before: a.cost, after: b.cost });
    }
  }
  if (rows.length) await tx.insert(priceChange).values(rows);
  return rows.length;
}

/** Latest price changes of one item, newest first. */
export async function priceHistory(itemId: string, limit = 20) {
  return db
    .select({ id: priceChange.id, label: priceChange.label, field: priceChange.field, before: priceChange.before, after: priceChange.after, by: priceChange.by, at: priceChange.createdAt, variantId: priceChange.variantId, unitId: priceChange.unitId })
    .from(priceChange)
    .where(eq(priceChange.itemId, itemId))
    .orderBy(desc(priceChange.createdAt))
    .limit(limit);
}
