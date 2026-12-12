import "server-only";
import { and, asc, eq, gte, lt, sql } from "drizzle-orm";
import { addDays, startOf, type DateRange } from "./date-range";
import { db } from "./db";
import { sale, saleItem, staff } from "./db/schema";

export type StaffRow = Awaited<ReturnType<typeof getStaffList>>[number];

/** A shop's staff with what each did in the range: sales, service jobs, commission, tips. */
export async function getStaffList(shopId: string, range: DateRange) {
  const from = startOf(range.from);
  const to = startOf(addDays(range.to, 1));
  const inRange = and(eq(sale.shopId, shopId), gte(sale.createdAt, from), lt(sale.createdAt, to));

  const sold = db
    .select({ staffId: sale.staffId, orders: sql<number>`count(*)::int`.as("orders"), amount: sql<number>`sum(${sale.total})::int`.as("amount") })
    .from(sale)
    .where(inRange)
    .groupBy(sale.staffId)
    .as("sold");
  const jobs = db
    .select({ staffId: saleItem.staffId, jobs: sql<number>`sum(${saleItem.qty})::int`.as("jobs"), commission: sql<number>`sum(${saleItem.commission})::int`.as("commission") })
    .from(saleItem)
    .innerJoin(sale, eq(saleItem.saleId, sale.id))
    .where(inRange)
    .groupBy(saleItem.staffId)
    .as("jobs");
  const tips = db
    .select({ staffId: sale.tipStaffId, tips: sql<number>`sum(${sale.tip})::int`.as("tips") })
    .from(sale)
    .where(inRange)
    .groupBy(sale.tipStaffId)
    .as("tips");

  const rows = await db
    .select({
      id: staff.id,
      name: staff.name,
      role: staff.role,
      perms: staff.perms,
      status: staff.status,
      lastLoginAt: staff.lastLoginAt,
      createdAt: staff.createdAt,
      orders: sql<number>`coalesce(${sold.orders}, 0)::int`,
      amount: sql<number>`coalesce(${sold.amount}, 0)::int`,
      jobs: sql<number>`coalesce(${jobs.jobs}, 0)::int`,
      commission: sql<number>`coalesce(${jobs.commission}, 0)::int`,
      tips: sql<number>`coalesce(${tips.tips}, 0)::int`,
    })
    .from(staff)
    .leftJoin(sold, eq(sold.staffId, staff.id))
    .leftJoin(jobs, eq(jobs.staffId, staff.id))
    .leftJoin(tips, eq(tips.staffId, staff.id))
    .where(eq(staff.shopId, shopId))
    .orderBy(asc(staff.status), asc(staff.createdAt));

  return rows.map((r) => ({ ...r, lastLoginAt: r.lastLoginAt?.toISOString() ?? null, createdAt: r.createdAt.toISOString() }));
}
