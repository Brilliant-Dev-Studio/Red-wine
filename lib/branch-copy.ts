import "server-only";
import { and, eq } from "drizzle-orm";
import type { db as Db } from "./db";
import { catalogItem, category, itemUnit, itemVariant, optionSet } from "./db/schema";

type Tx = Parameters<Parameters<typeof Db.transaction>[0]>[0];

const CHUNK = 400;
async function insertAll<T>(rows: T[], run: (part: T[]) => Promise<unknown>) {
  for (let i = 0; i < rows.length; i += CHUNK) await run(rows.slice(i, i + CHUNK));
}

/**
 * Copy one shop's catalogue into a new branch: categories, option lists,
 * items with their variants and pack units, prices and costs. Stock starts at
 * zero (each shop counts its own), and nothing about sales, customers or
 * history comes along. Returns how many items were copied.
 */
export async function copyCatalog(tx: Tx, fromShopId: string, toShopId: string) {
  const [cats, sets, items, variants, units] = await Promise.all([
    tx.select().from(category).where(eq(category.shopId, fromShopId)),
    tx.select().from(optionSet).where(eq(optionSet.shopId, fromShopId)),
    tx.select().from(catalogItem).where(eq(catalogItem.shopId, fromShopId)),
    tx.select().from(itemVariant).where(eq(itemVariant.shopId, fromShopId)),
    tx.select().from(itemUnit).where(eq(itemUnit.shopId, fromShopId)),
  ]);

  const catId = new Map(cats.map((c) => [c.id, crypto.randomUUID()]));
  const itemId = new Map(items.map((i) => [i.id, crypto.randomUUID()]));
  const now = new Date();

  await insertAll(
    cats.map((c) => ({ ...c, id: catId.get(c.id)!, shopId: toShopId, createdAt: now })),
    (part) => tx.insert(category).values(part),
  );
  await insertAll(
    sets.map((s) => ({
      ...s,
      id: crypto.randomUUID(),
      shopId: toShopId,
      categoryIds: s.categoryIds.map((c) => catId.get(c)).filter((c): c is string => !!c),
      createdAt: now,
    })),
    (part) => tx.insert(optionSet).values(part),
  );
  await insertAll(
    items.map((i) => ({
      ...i,
      id: itemId.get(i.id)!,
      shopId: toShopId,
      categoryId: i.categoryId ? (catId.get(i.categoryId) ?? null) : null,
      // Services aren't stocked (null); products start empty in the branch.
      stock: i.stock === null ? null : 0,
      createdAt: now,
      updatedAt: now,
    })),
    (part) => tx.insert(catalogItem).values(part),
  );
  await insertAll(
    variants.filter((v) => itemId.has(v.itemId)).map((v) => ({ ...v, id: crypto.randomUUID(), itemId: itemId.get(v.itemId)!, shopId: toShopId, stock: 0 })),
    (part) => tx.insert(itemVariant).values(part),
  );
  await insertAll(
    units.filter((u) => itemId.has(u.itemId)).map((u) => ({ ...u, id: crypto.randomUUID(), itemId: itemId.get(u.itemId)!, shopId: toShopId })),
    (part) => tx.insert(itemUnit).values(part),
  );
  return items.length;
}

/**
 * Copy one item (with its variants and pack units) into another of the
 * owner's shops, for a transfer that arrives where the item doesn't exist
 * yet. The category is matched by name and made if missing. Stock starts at
 * zero; the caller adds what arrived. Returns the new item id and its
 * variants keyed by their values ("M / အမည်း").
 */
export async function copyItemTo(tx: Tx, fromItemId: string, toShopId: string) {
  const [it] = await tx.select().from(catalogItem).where(eq(catalogItem.id, fromItemId));
  if (!it) return null;
  const [variants, units, cat] = await Promise.all([
    tx.select().from(itemVariant).where(eq(itemVariant.itemId, it.id)),
    tx.select().from(itemUnit).where(eq(itemUnit.itemId, it.id)),
    it.categoryId ? tx.select({ name: category.name }).from(category).where(eq(category.id, it.categoryId)) : Promise.resolve([]),
  ]);

  let categoryId: string | null = null;
  if (cat[0]) {
    const [found] = await tx.select({ id: category.id }).from(category).where(and(eq(category.shopId, toShopId), eq(category.name, cat[0].name)));
    if (found) categoryId = found.id;
    else {
      const [made] = await tx.insert(category).values({ shopId: toShopId, name: cat[0].name }).onConflictDoNothing().returning({ id: category.id });
      categoryId = made?.id ?? null;
    }
  }

  const now = new Date();
  const newId = crypto.randomUUID();
  await tx.insert(catalogItem).values({ ...it, id: newId, shopId: toShopId, categoryId, stock: 0, createdAt: now, updatedAt: now });
  const byValues = new Map<string, string>();
  if (variants.length) {
    const rows = variants.map((v) => ({ ...v, id: crypto.randomUUID(), itemId: newId, shopId: toShopId, stock: 0 }));
    await tx.insert(itemVariant).values(rows);
    for (const v of rows) byValues.set(v.values.join(" / "), v.id);
  }
  if (units.length) await tx.insert(itemUnit).values(units.map((u) => ({ ...u, id: crypto.randomUUID(), itemId: newId, shopId: toShopId })));
  return { itemId: newId, variants: byValues };
}
