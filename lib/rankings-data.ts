import "server-only";
import { and, countDistinct, desc, eq, gte, lt, sql } from "drizzle-orm";
import { addDays, startOf, type DateRange } from "./date-range";
import { db } from "./db";
import { catalogItem, sale, shop, type BusinessType } from "./db/schema";

export type ShopRank = { id: string; name: string; businessType: BusinessType; value: number; revenue?: number };
export type NameRank = { name: string; value: number };

export type Rankings = {
  orders: ShopRank[];
  products: ShopRank[];
  services: ShopRank[];
  popularServices: NameRank[];
  totalOrders: number;
  totalRevenue: number;
};

const LIMIT = 5;

/** Leaderboards for the admin dashboard. Orders follow the date range; catalog counts are as of now. */
export async function getRankings(range: DateRange): Promise<Rankings> {
  const from = startOf(range.from);
  const to = startOf(addDays(range.to, 1));
  const inRange = and(gte(sale.createdAt, from), lt(sale.createdAt, to));

  const orders = sql<number>`count(${sale.id})::int`;
  const revenue = sql<number>`coalesce(sum(${sale.total}), 0)::bigint`;
  const items = sql<number>`count(${catalogItem.id})::int`;

  const [orderRows, totals, productRows, serviceRows, popular] = await Promise.all([
    db
      .select({ id: shop.id, name: shop.name, businessType: shop.businessType, value: orders, revenue })
      .from(sale)
      .innerJoin(shop, eq(sale.shopId, shop.id))
      .where(inRange)
      .groupBy(shop.id)
      .orderBy(desc(orders), desc(revenue))
      .limit(LIMIT),
    db.select({ n: orders, r: revenue }).from(sale).where(inRange),
    db
      .select({ id: shop.id, name: shop.name, businessType: shop.businessType, value: items })
      .from(catalogItem)
      .innerJoin(shop, eq(catalogItem.shopId, shop.id))
      .where(eq(catalogItem.kind, "product"))
      .groupBy(shop.id)
      .orderBy(desc(items))
      .limit(LIMIT),
    db
      .select({ id: shop.id, name: shop.name, businessType: shop.businessType, value: items })
      .from(catalogItem)
      .innerJoin(shop, eq(catalogItem.shopId, shop.id))
      .where(eq(catalogItem.kind, "service"))
      .groupBy(shop.id)
      .orderBy(desc(items))
      .limit(LIMIT),
    // Which services the most shops offer (same name across shops).
    db
      .select({ name: catalogItem.name, value: countDistinct(catalogItem.shopId) })
      .from(catalogItem)
      .where(eq(catalogItem.kind, "service"))
      .groupBy(catalogItem.name)
      .orderBy(desc(countDistinct(catalogItem.shopId)), catalogItem.name)
      .limit(LIMIT),
  ]);

  return {
    orders: orderRows.map((r) => ({ ...r, revenue: Number(r.revenue) })),
    products: productRows,
    services: serviceRows,
    popularServices: popular,
    totalOrders: totals[0]?.n ?? 0,
    totalRevenue: Number(totals[0]?.r ?? 0),
  };
}
