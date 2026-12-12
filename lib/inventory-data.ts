import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { getCatalog } from "./catalog-data";
import { db } from "./db";
import { catalogItem, itemVariant, stockMove, type StockReason } from "./db/schema";
import type { PackUnit } from "./units";

export const MOVES_PAGE = 30;

/** One stock line: an item, or one variant of an item with variants. */
export type StockRow = {
  key: string;
  itemId: string;
  variantId: string | null;
  name: string;
  variant: string | null;
  category: string | null;
  unit: string;
  units: PackUnit[];
  stock: number;
  lowAt: number;
  cost: number;
  price: number;
  imageUrl: string | null;
};

export async function getStock(shopId: string) {
  const { rows } = await getCatalog(shopId, "product");
  const out: StockRow[] = [];
  for (const r of rows) {
    const base = { itemId: r.id, name: r.name, category: r.category, unit: r.unit, units: r.units, lowAt: r.lowStockAt, cost: r.cost, imageUrl: r.imageUrl };
    if (r.variants.length) {
      for (const v of r.variants) out.push({ ...base, key: `v:${v.id}`, variantId: v.id, variant: v.values.join(" / "), stock: v.stock, price: v.price ?? r.price });
    } else {
      out.push({ ...base, key: `i:${r.id}`, variantId: null, variant: null, stock: r.stock ?? 0, price: r.price });
    }
  }
  return out;
}

export type MoveRow = Awaited<ReturnType<typeof getMoves>>["rows"][number];

/** Stock history, newest first. */
export async function getMoves(shopId: string, page: number, reason: StockReason | "all") {
  const where = and(eq(stockMove.shopId, shopId), reason === "all" ? undefined : eq(stockMove.reason, reason));
  const [rows, [{ n }]] = await Promise.all([
    db
      .select({
        id: stockMove.id,
        at: stockMove.createdAt,
        name: catalogItem.name,
        unit: catalogItem.unit,
        imageUrl: catalogItem.imageUrl,
        variant: itemVariant.values,
        change: stockMove.change,
        after: stockMove.after,
        reason: stockMove.reason,
        unitCost: stockMove.unitCost,
        note: stockMove.note,
        saleId: stockMove.saleId,
      })
      .from(stockMove)
      .innerJoin(catalogItem, eq(stockMove.itemId, catalogItem.id))
      .leftJoin(itemVariant, eq(stockMove.variantId, itemVariant.id))
      .where(where)
      .orderBy(desc(stockMove.createdAt))
      .limit(MOVES_PAGE)
      .offset((page - 1) * MOVES_PAGE),
    db.select({ n: sql<number>`count(*)::int` }).from(stockMove).where(where),
  ]);
  return { rows: rows.map((r) => ({ ...r, variant: r.variant ? r.variant.join(" / ") : null, at: r.at.toISOString() })), total: n, pages: Math.max(1, Math.ceil(n / MOVES_PAGE)) };
}
