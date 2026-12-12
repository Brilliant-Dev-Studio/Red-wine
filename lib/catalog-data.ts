import "server-only";
import { and, asc, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { addDays, daysBetween, startOf, type DateRange } from "./date-range";
import { db } from "./db";
import { category, catalogItem, customer, itemUnit, itemVariant, sale, saleItem, type ItemKind, type VariantOption } from "./db/schema";
import type { PackUnit } from "./units";

export type CatalogVariant = { id: string; values: string[]; price: number | null; stock: number; barcode: string | null };

export type CatalogRow = {
  id: string;
  kind: ItemKind;
  name: string;
  categoryId: string | null;
  category: string | null;
  price: number;
  cost: number;
  wholesalePrice: number | null;
  stock: number | null;
  lowStockAt: number;
  unit: string;
  barcode: string | null;
  liveCode: string | null;
  expiresOn: string | null;
  options: VariantOption[];
  durationMin: number | null;
  commissionPct: number | null;
  imageUrl: string | null;
  variants: CatalogVariant[];
  units: PackUnit[];
};

/** A shop's products or services with their variants and categories (plain data for the client). */
export async function getCatalog(shopId: string, kind: ItemKind) {
  const [items, cats] = await Promise.all([
    db
      .select({
        id: catalogItem.id,
        kind: catalogItem.kind,
        name: catalogItem.name,
        categoryId: catalogItem.categoryId,
        category: category.name,
        price: catalogItem.price,
        cost: catalogItem.cost,
        wholesalePrice: catalogItem.wholesalePrice,
        stock: catalogItem.stock,
        lowStockAt: catalogItem.lowStockAt,
        unit: catalogItem.unit,
        barcode: catalogItem.barcode,
        liveCode: catalogItem.liveCode,
        expiresOn: catalogItem.expiresOn,
        options: catalogItem.options,
        durationMin: catalogItem.durationMin,
        commissionPct: catalogItem.commissionPct,
        imageUrl: catalogItem.imageUrl,
      })
      .from(catalogItem)
      .leftJoin(category, eq(catalogItem.categoryId, category.id))
      .where(and(eq(catalogItem.shopId, shopId), eq(catalogItem.kind, kind)))
      .orderBy(asc(catalogItem.name))
      .limit(2000),
    db.select({ id: category.id, name: category.name }).from(category).where(eq(category.shopId, shopId)).orderBy(asc(category.name)),
  ]);

  const ids = items.map((i) => i.id);
  const packs = ids.length
    ? await db
        .select({ id: itemUnit.id, itemId: itemUnit.itemId, name: itemUnit.name, factor: itemUnit.factor, price: itemUnit.price, barcode: itemUnit.barcode })
        .from(itemUnit)
        .where(inArray(itemUnit.itemId, ids))
        .orderBy(asc(itemUnit.sort))
    : [];
  const unitsByItem = new Map<string, PackUnit[]>();
  for (const { itemId, ...u } of packs) unitsByItem.set(itemId, [...(unitsByItem.get(itemId) ?? []), u]);

  const variants = items.length
    ? await db
        .select({ id: itemVariant.id, itemId: itemVariant.itemId, values: itemVariant.values, price: itemVariant.price, stock: itemVariant.stock, barcode: itemVariant.barcode })
        .from(itemVariant)
        .where(inArray(itemVariant.itemId, items.map((i) => i.id)))
        .orderBy(asc(itemVariant.sort))
    : [];

  const byItem = new Map<string, CatalogVariant[]>();
  for (const { itemId, ...v } of variants) byItem.set(itemId, [...(byItem.get(itemId) ?? []), v]);

  const rows: CatalogRow[] = items.map((i) => ({ ...i, variants: byItem.get(i.id) ?? [], units: unitsByItem.get(i.id) ?? [] }));
  // Only categories in use for this kind, plus empty ones (so a new category shows up).
  const used = new Set(rows.map((r) => r.categoryId));
  const allCats = cats.map((c) => ({ ...c, count: rows.filter((r) => r.categoryId === c.id).length, used: used.has(c.id) }));
  return { rows, categories: allCats };
}

/* ---------- one item: details, variants, sales over a range ---------- */

export type ItemDetail = NonNullable<Awaited<ReturnType<typeof getItemDetail>>>;

export async function getItemDetail(shopId: string, id: string, range: DateRange) {
  const [item] = await db
    .select({ row: catalogItem, category: category.name })
    .from(catalogItem)
    .leftJoin(category, eq(catalogItem.categoryId, category.id))
    .where(and(eq(catalogItem.shopId, shopId), eq(catalogItem.id, id)))
    .limit(1);
  if (!item) return null;

  const len = daysBetween(range.from, range.to);
  const start = startOf(range.from);
  const end = startOf(addDays(range.to, 1));
  const prevStart = startOf(addDays(range.from, -len));

  const [variants, units, lines, lifetime, recent] = await Promise.all([
    db.select().from(itemVariant).where(eq(itemVariant.itemId, id)).orderBy(asc(itemVariant.sort)),
    db
      .select({ id: itemUnit.id, name: itemUnit.name, factor: itemUnit.factor, price: itemUnit.price, barcode: itemUnit.barcode })
      .from(itemUnit)
      .where(eq(itemUnit.itemId, id))
      .orderBy(asc(itemUnit.sort)),
    db
      .select({ qty: saleItem.qty, factor: saleItem.unitFactor, price: saleItem.price, cost: saleItem.cost, variantId: saleItem.variantId, at: sale.createdAt })
      .from(saleItem)
      .innerJoin(sale, eq(saleItem.saleId, sale.id))
      .where(and(eq(saleItem.itemId, id), eq(sale.shopId, shopId), gte(sale.createdAt, prevStart), lt(sale.createdAt, end))),
    db
      .select({ qty: sql<number>`coalesce(sum(${saleItem.qty} * ${saleItem.unitFactor}), 0)::int`, first: sql<Date | null>`min(${sale.createdAt})` })
      .from(saleItem)
      .innerJoin(sale, eq(saleItem.saleId, sale.id))
      .where(and(eq(saleItem.itemId, id), eq(sale.shopId, shopId))),
    db
      .select({ id: saleItem.id, qty: saleItem.qty, unitName: saleItem.unitName, price: saleItem.price, name: saleItem.name, at: sale.createdAt, customer: customer.name, due: sale.due })
      .from(saleItem)
      .innerJoin(sale, eq(saleItem.saleId, sale.id))
      .leftJoin(customer, eq(sale.customerId, customer.id))
      .where(and(eq(saleItem.itemId, id), eq(sale.shopId, shopId)))
      .orderBy(desc(sale.createdAt))
      .limit(8),
  ]);

  const cur = lines.filter((l) => l.at >= start);
  const prev = lines.filter((l) => l.at < start);
  const tally = (ls: typeof lines) => ({
    qty: ls.reduce((t, l) => t + l.qty * l.factor, 0),
    revenue: ls.reduce((t, l) => t + l.qty * l.price, 0),
    profit: ls.reduce((t, l) => t + l.qty * (l.price - l.cost), 0),
    orders: ls.length,
  });

  const step = len > 45 ? 7 : 1;
  const buckets: { from: string; to: string; qty: number; revenue: number }[] = [];
  for (let d = range.from; d <= range.to; d = addDays(d, step)) {
    const last = addDays(d, step - 1) > range.to ? range.to : addDays(d, step - 1);
    const a = startOf(d).getTime();
    const b = startOf(addDays(last, 1)).getTime();
    const inB = cur.filter((l) => l.at.getTime() >= a && l.at.getTime() < b);
    buckets.push({ from: d, to: last, qty: inB.reduce((t, l) => t + l.qty * l.factor, 0), revenue: inB.reduce((t, l) => t + l.qty * l.price, 0) });
  }

  const soldByVariant = new Map<string, number>();
  for (const l of cur) if (l.variantId) soldByVariant.set(l.variantId, (soldByVariant.get(l.variantId) ?? 0) + l.qty * l.factor);

  const { row } = item;
  const now = Date.now();
  return {
    item: { ...row, category: item.category },
    units,
    variants: variants.map((v) => ({ id: v.id, values: v.values, price: v.price, stock: v.stock, barcode: v.barcode, sold: soldByVariant.get(v.id) ?? 0 })),
    totals: tally(cur),
    previous: tally(prev),
    buckets,
    granularity: step === 7 ? ("week" as const) : ("day" as const),
    lifetimeQty: lifetime[0]?.qty ?? 0,
    firstSoldAt: lifetime[0]?.first ? new Date(lifetime[0].first) : null,
    recent: recent.map((r) => ({ ...r, minutesAgo: Math.max(0, Math.round((now - r.at.getTime()) / 60_000)) })),
    daysOfStock: (() => {
      const perDay = tally(cur).qty / len;
      return row.stock !== null && perDay > 0 ? Math.floor(row.stock / perDay) : null;
    })(),
  };
}
