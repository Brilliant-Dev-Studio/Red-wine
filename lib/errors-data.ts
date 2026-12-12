import "server-only";
import { and, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { addDays, daysBetween, startOf, type DateRange } from "./date-range";
import { db } from "./db";
import { catalogItem, ERROR_REASONS, itemVariant, stockMove, type ErrorReason } from "./db/schema";

/*
 * Product errors = stock written off as broken (damage), faulty from the
 * supplier (defect) or out of date (expired). They are ordinary stock moves;
 * the loss is the units times the buying cost saved on the move.
 */

const isError = inArray(stockMove.reason, [...ERROR_REASONS]);
const units = sql<number>`coalesce(sum(-${stockMove.change}), 0)::int`;
const loss = sql<number>`coalesce(sum(-${stockMove.change} * coalesce(${stockMove.unitCost}, 0)), 0)::int`;

export type ErrorRecord = {
  id: string;
  itemId: string;
  name: string;
  variant: string | null;
  imageUrl: string | null;
  unit: string;
  reason: ErrorReason;
  qty: number;
  loss: number;
  note: string | null;
  minutesAgo: number;
  at: string;
};

export async function getProductErrors(shopId: string, range: DateRange, now = Date.now()) {
  const len = daysBetween(range.from, range.to);
  const start = startOf(range.from);
  const end = startOf(addDays(range.to, 1));
  const prevStart = startOf(addDays(range.from, -len));
  const inRange = and(eq(stockMove.shopId, shopId), isError, gte(stockMove.createdAt, start), lt(stockMove.createdAt, end));

  const [[tot], [prev], byReason, byItem, recent] = await Promise.all([
    db.select({ units, loss, n: sql<number>`count(*)::int` }).from(stockMove).where(inRange),
    db
      .select({ loss })
      .from(stockMove)
      .where(and(eq(stockMove.shopId, shopId), isError, gte(stockMove.createdAt, prevStart), lt(stockMove.createdAt, start))),
    db.select({ reason: stockMove.reason, units, loss, n: sql<number>`count(*)::int` }).from(stockMove).where(inRange).groupBy(stockMove.reason),
    db
      .select({ itemId: stockMove.itemId, name: catalogItem.name, imageUrl: catalogItem.imageUrl, unit: catalogItem.unit, units, loss })
      .from(stockMove)
      .innerJoin(catalogItem, eq(stockMove.itemId, catalogItem.id))
      .where(inRange)
      .groupBy(stockMove.itemId, catalogItem.name, catalogItem.imageUrl, catalogItem.unit)
      .orderBy(desc(units))
      .limit(5),
    db
      .select({
        id: stockMove.id,
        itemId: stockMove.itemId,
        name: catalogItem.name,
        values: itemVariant.values,
        imageUrl: catalogItem.imageUrl,
        unit: catalogItem.unit,
        reason: stockMove.reason,
        change: stockMove.change,
        unitCost: stockMove.unitCost,
        note: stockMove.note,
        at: stockMove.createdAt,
      })
      .from(stockMove)
      .innerJoin(catalogItem, eq(stockMove.itemId, catalogItem.id))
      .leftJoin(itemVariant, eq(stockMove.variantId, itemVariant.id))
      .where(inRange)
      .orderBy(desc(stockMove.createdAt))
      .limit(60),
  ]);

  return {
    units: tot.units,
    loss: tot.loss,
    records: tot.n,
    previousLoss: prev.loss,
    byReason: ERROR_REASONS.map((r) => {
      const x = byReason.find((b) => b.reason === r);
      return { reason: r, units: x?.units ?? 0, loss: x?.loss ?? 0, n: x?.n ?? 0 };
    }),
    byItem,
    recent: recent.map(
      (r): ErrorRecord => ({
        id: r.id,
        itemId: r.itemId,
        name: r.name,
        variant: r.values?.length ? r.values.join(" / ") : null,
        imageUrl: r.imageUrl,
        unit: r.unit,
        reason: r.reason as ErrorReason,
        qty: -r.change,
        loss: -r.change * (r.unitCost ?? 0),
        note: r.note,
        minutesAgo: Math.max(0, Math.round((now - r.at.getTime()) / 60_000)),
        at: r.at.toISOString(),
      }),
    ),
  };
}

export type ProductErrors = Awaited<ReturnType<typeof getProductErrors>>;

/** Error write-offs of one product (all time), for its detail page. */
export async function errorsForItem(shopId: string, itemId: string) {
  const [row] = await db
    .select({ units, loss, n: sql<number>`count(*)::int` })
    .from(stockMove)
    .where(and(eq(stockMove.shopId, shopId), eq(stockMove.itemId, itemId), isError));
  return row;
}
