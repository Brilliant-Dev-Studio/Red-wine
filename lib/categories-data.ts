import "server-only";
import { and, asc, eq, gte, sql } from "drizzle-orm";
import { db } from "./db";
import { catalogItem, category, optionSet, sale, saleItem } from "./db/schema";

export type CategoryCard = {
  /** null = items without a category. */
  id: string | null;
  name: string;
  products: number;
  services: number;
  /** Units on hand and their selling value. */
  stock: number;
  stockValue: number;
  /** Products at or below their low-stock mark. */
  low: number;
  /** Sales of the category's items in the last 30 days. */
  sold30: number;
  qty30: number;
  /** A few items with photos, for the card. */
  thumbs: { id: string; name: string; imageUrl: string | null }[];
  /** Option lists (Size …) filled in for new products here. */
  optionSets: { id: string; name: string }[];
};

/** Every category of a shop with what is in it, how it sells and what it is linked to. */
export async function getCategories(shopId: string, now = Date.now()): Promise<{ cards: CategoryCard[]; total: number }> {
  const since = new Date(now - 30 * 86_400_000);
  const [cats, items, sold, sets] = await Promise.all([
    db.select({ id: category.id, name: category.name }).from(category).where(eq(category.shopId, shopId)).orderBy(asc(category.name)),
    db
      .select({
        id: catalogItem.id,
        categoryId: catalogItem.categoryId,
        kind: catalogItem.kind,
        name: catalogItem.name,
        imageUrl: catalogItem.imageUrl,
        price: catalogItem.price,
        stock: catalogItem.stock,
        lowStockAt: catalogItem.lowStockAt,
      })
      .from(catalogItem)
      .where(eq(catalogItem.shopId, shopId))
      .orderBy(asc(catalogItem.name)),
    db
      .select({
        categoryId: catalogItem.categoryId,
        amount: sql<number>`coalesce(sum(${saleItem.qty} * ${saleItem.price}), 0)::int`,
        qty: sql<number>`coalesce(sum(${saleItem.qty} * ${saleItem.unitFactor}), 0)::int`,
      })
      .from(saleItem)
      .innerJoin(sale, eq(saleItem.saleId, sale.id))
      .innerJoin(catalogItem, eq(saleItem.itemId, catalogItem.id))
      .where(and(eq(sale.shopId, shopId), gte(sale.createdAt, since)))
      .groupBy(catalogItem.categoryId),
    db.select({ id: optionSet.id, name: optionSet.name, categoryIds: optionSet.categoryIds }).from(optionSet).where(eq(optionSet.shopId, shopId)).orderBy(asc(optionSet.name)),
  ]);

  const card = (id: string | null, name: string): CategoryCard => {
    const mine = items.filter((i) => i.categoryId === id);
    const products = mine.filter((i) => i.kind === "product");
    const s = sold.find((x) => x.categoryId === id);
    return {
      id,
      name,
      products: products.length,
      services: mine.length - products.length,
      stock: products.reduce((t, i) => t + Math.max(0, i.stock ?? 0), 0),
      stockValue: products.reduce((t, i) => t + Math.max(0, i.stock ?? 0) * i.price, 0),
      low: products.filter((i) => i.stock !== null && i.stock <= i.lowStockAt).length,
      sold30: s?.amount ?? 0,
      qty30: s?.qty ?? 0,
      // Items with a photo first.
      thumbs: [...mine]
        .sort((a, b) => Number(!!b.imageUrl) - Number(!!a.imageUrl))
        .slice(0, 4)
        .map((i) => ({ id: i.id, name: i.name, imageUrl: i.imageUrl })),
      optionSets: id ? sets.filter((o) => o.categoryIds.includes(id)).map((o) => ({ id: o.id, name: o.name })) : [],
    };
  };

  const cards = cats.map((c) => card(c.id, c.name));
  const loose = card(null, "အုပ်စု မရှိ");
  return { cards: loose.products + loose.services ? [...cards, loose] : cards, total: items.length };
}
