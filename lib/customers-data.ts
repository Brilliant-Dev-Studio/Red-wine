import "server-only";
import { and, asc, desc, eq, gt, sql } from "drizzle-orm";
import { db } from "./db";
import { itemNames } from "./orders-data";
import { catalogItem, customer, sale, saleItem } from "./db/schema";

const DAY = 86_400_000;

export type CustomerRow = Awaited<ReturnType<typeof listCustomers>>[number];

/** Every customer of a shop with visit / spend / credit totals. */
export async function listCustomers(shopId: string) {
  const stats = db
    .select({
      customerId: sale.customerId,
      orders: sql<number>`count(*)::int`.as("orders"),
      spent: sql<number>`coalesce(sum(${sale.total}), 0)::int`.as("spent"),
      due: sql<number>`coalesce(sum(${sale.due}), 0)::int`.as("due"),
      dueBills: sql<number>`(count(*) filter (where ${sale.due} > 0))::int`.as("due_bills"),
      last: sql<Date | null>`max(${sale.createdAt})`.as("last"),
    })
    .from(sale)
    .where(eq(sale.shopId, shopId))
    .groupBy(sale.customerId)
    .as("stats");

  const rows = await db
    .select({
      id: customer.id,
      name: customer.name,
      phone: customer.phone,
      address: customer.address,
      note: customer.note,
      createdAt: customer.createdAt,
      orders: sql<number>`coalesce(${stats.orders}, 0)::int`,
      spent: sql<number>`coalesce(${stats.spent}, 0)::int`,
      due: sql<number>`coalesce(${stats.due}, 0)::int`,
      dueBills: sql<number>`coalesce(${stats.dueBills}, 0)::int`,
      last: stats.last,
    })
    .from(customer)
    .leftJoin(stats, eq(stats.customerId, customer.id))
    .where(eq(customer.shopId, shopId))
    .orderBy(desc(customer.createdAt))
    .limit(5000);

  const now = Date.now();
  return rows.map((r) => {
    const last = r.last ? new Date(r.last) : null;
    return {
      ...r,
      createdAt: r.createdAt.toISOString(),
      last: last?.toISOString() ?? null,
      /** Whole days since the last order; null when they never ordered. */
      daysAgo: last ? Math.floor((now - last.getTime()) / DAY) : null,
      isNew: now - r.createdAt.getTime() < 30 * DAY,
    };
  });
}

/** One customer with totals, recent orders and favourite items. */
export const CUSTOMER_ORDERS_PAGE = 20;

export async function getCustomer(shopId: string, id: string, page = 1) {
  const [c] = await db
    .select()
    .from(customer)
    .where(and(eq(customer.id, id), eq(customer.shopId, shopId)));
  if (!c) return null;
  const mine = and(eq(sale.shopId, shopId), eq(sale.customerId, id));
  const [[t], orders, favs, open] = await Promise.all([
    db
      .select({
        orders: sql<number>`count(*)::int`,
        spent: sql<number>`coalesce(sum(${sale.total}), 0)::int`,
        profit: sql<number>`coalesce(sum(${sale.total} - ${sale.cost}), 0)::int`,
        due: sql<number>`coalesce(sum(${sale.due}), 0)::int`,
        first: sql<Date | null>`min(${sale.createdAt})`,
        last: sql<Date | null>`max(${sale.createdAt})`,
      })
      .from(sale)
      .where(mine),
    db
      .select({ id: sale.id, receiptNo: sale.receiptNo, at: sale.createdAt, total: sale.total, due: sale.due, items: sale.itemCount, names: itemNames })
      .from(sale)
      .where(mine)
      .orderBy(desc(sale.createdAt))
      .limit(CUSTOMER_ORDERS_PAGE)
      .offset((page - 1) * CUSTOMER_ORDERS_PAGE),
    db
      .select({
        name: saleItem.name,
        imageUrl: catalogItem.imageUrl,
        qty: sql<number>`sum(${saleItem.qty})::int`,
        amount: sql<number>`sum(${saleItem.qty} * ${saleItem.price})::int`,
      })
      .from(saleItem)
      .innerJoin(sale, eq(saleItem.saleId, sale.id))
      .leftJoin(catalogItem, eq(saleItem.itemId, catalogItem.id))
      .where(mine)
      .groupBy(saleItem.name, catalogItem.imageUrl)
      .orderBy(desc(sql`sum(${saleItem.qty})`))
      .limit(5),
    // Bills still owing money, oldest first (the order repayments settle them in).
    db
      .select({
        id: sale.id,
        receiptNo: sale.receiptNo,
        at: sale.createdAt,
        total: sale.total,
        due: sale.due,
        items: itemNames,
      })
      .from(sale)
      .where(and(mine, gt(sale.due, 0)))
      .orderBy(asc(sale.createdAt))
      .limit(100),
  ]);
  const now = Date.now();
  const last = t.last ? new Date(t.last) : null;
  return {
    customer: { id: c.id, name: c.name, phone: c.phone, address: c.address, note: c.note, createdAt: c.createdAt.toISOString() },
    stats: { ...t, first: t.first ? new Date(t.first).toISOString() : null, last: last?.toISOString() ?? null, daysAgo: last ? Math.floor((now - last.getTime()) / DAY) : null },
    orders: orders.map((o) => ({ ...o, at: o.at.toISOString() })),
    favs,
    openBills: open.map((b) => ({ ...b, at: b.at.toISOString(), days: Math.floor((now - b.at.getTime()) / DAY) })),
  };
}
