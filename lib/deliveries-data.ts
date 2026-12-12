import "server-only";
import { and, asc, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { db } from "./db";
import { customer, delivery, sale, saleItem, type DeliveryEvent, type DeliveryLine, type DeliveryStatus, type FeeBy } from "./db/schema";
import { deliveryExtraSum } from "./extras-data";
import { itemNames } from "./orders-data";

/** Tabs on the deliveries page. "open" = waiting + on the way. */
export const DELIVERY_TABS = ["open", "pending", "sent", "delivered", "returned", "all"] as const;
export type DeliveryTab = (typeof DELIVERY_TABS)[number];
export const isDeliveryTab = (v: unknown): v is DeliveryTab => (DELIVERY_TABS as readonly unknown[]).includes(v);

export const PAGE_SIZE = 30;

/** One row as the client list needs it (plain data). */
export type DeliveryRow = {
  id: string;
  saleId: string | null;
  receiptNo: number | null;
  customerId: string | null;
  name: string;
  phone: string | null;
  address: string | null;
  items: string | null;
  lines: DeliveryLine[];
  courier: string | null;
  courierPhone: string | null;
  trackingNo: string | null;
  cod: number;
  fee: number;
  feeBy: FeeBy;
  /** Delivery fee on the linked bill (null = no bill linked). */
  billFee: number | null;
  status: DeliveryStatus;
  codSettled: boolean;
  note: string | null;
  history: DeliveryEvent[];
  createdAt: string;
};

const tabWhere = (tab: DeliveryTab): SQL | undefined =>
  tab === "open"
    ? sql`${delivery.status} in ('pending','sent')`
    : tab === "all"
      ? undefined
      : eq(delivery.status, tab);

export async function listDeliveries(shopId: string, { tab, q, page }: { tab: DeliveryTab; q: string; page: number }) {
  const like = `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
  const where = and(
    eq(delivery.shopId, shopId),
    tabWhere(tab),
    q ? or(ilike(delivery.name, like), ilike(delivery.phone, like), ilike(delivery.trackingNo, like), ilike(delivery.courier, like), ilike(delivery.items, like), ilike(delivery.address, like)) : undefined,
  );

  const [rows, [{ total }], counts, [money], couriers] = await Promise.all([
    db
      .select({
        id: delivery.id,
        saleId: delivery.saleId,
        receiptNo: sale.receiptNo,
        customerId: delivery.customerId,
        name: delivery.name,
        phone: delivery.phone,
        address: delivery.address,
        items: delivery.items,
        lines: delivery.lines,
        courier: delivery.courier,
        courierPhone: delivery.courierPhone,
        trackingNo: delivery.trackingNo,
        cod: delivery.cod,
        fee: delivery.fee,
        feeBy: delivery.feeBy,
        billFee: sql<number | null>`case when ${sale.id} is null then null else ${deliveryExtraSum(sale.extras)} end`,
        status: delivery.status,
        codSettledAt: delivery.codSettledAt,
        note: delivery.note,
        history: delivery.history,
        createdAt: delivery.createdAt,
      })
      .from(delivery)
      .leftJoin(sale, eq(delivery.saleId, sale.id))
      .where(where)
      .orderBy(desc(delivery.createdAt))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db.select({ total: sql<number>`count(*)::int` }).from(delivery).where(where),
    db
      .select({ status: delivery.status, n: sql<number>`count(*)::int` })
      .from(delivery)
      .where(eq(delivery.shopId, shopId))
      .groupBy(delivery.status),
    // COD the couriers still hold: delivered, not yet handed over.
    db
      .select({
        codOwed: sql<number>`coalesce(sum(${delivery.cod}) filter (where ${delivery.status} = 'delivered' and ${delivery.codSettledAt} is null), 0)::int`,
        codOwedN: sql<number>`count(*) filter (where ${delivery.status} = 'delivered' and ${delivery.cod} > 0 and ${delivery.codSettledAt} is null)::int`,
        onRoadCod: sql<number>`coalesce(sum(${delivery.cod}) filter (where ${delivery.status} = 'sent'), 0)::int`,
      })
      .from(delivery)
      .where(eq(delivery.shopId, shopId)),
    // Recent couriers first, for the suggestion list.
    db
      .select({ courier: delivery.courier, phone: sql<string | null>`max(${delivery.courierPhone})` })
      .from(delivery)
      .where(and(eq(delivery.shopId, shopId), sql`${delivery.courier} is not null`))
      .groupBy(delivery.courier)
      .orderBy(sql`max(${delivery.createdAt}) desc`)
      .limit(12),
  ]);

  const n = (s: DeliveryStatus) => counts.find((c) => c.status === s)?.n ?? 0;
  return {
    rows: rows.map(({ codSettledAt, createdAt, ...r }): DeliveryRow => ({ ...r, codSettled: !!codSettledAt, createdAt: createdAt.toISOString() })),
    total,
    counts: { pending: n("pending"), sent: n("sent"), delivered: n("delivered"), returned: n("returned"), cancelled: n("cancelled") },
    codOwed: money.codOwed,
    codOwedN: money.codOwedN,
    onRoadCod: money.onRoadCod,
    couriers: couriers.filter((c): c is { courier: string; phone: string | null } => !!c.courier),
  };
}

/** Starting values for a new delivery made from an order. */
/** `cod` = what is still unpaid on the bill; `billFee` = the delivery fee already on it. */
export type DeliveryPrefill = { saleId: string; receiptNo: number | null; customerId: string | null; name: string; phone: string; address: string; items: string; lines: DeliveryLine[]; cod: number; billFee: number };

export async function deliveryPrefill(shopId: string, saleId: string): Promise<DeliveryPrefill | null> {
  const [s] = await db
    .select({
      id: sale.id,
      receiptNo: sale.receiptNo,
      due: sale.due,
      customerId: sale.customerId,
      name: customer.name,
      phone: customer.phone,
      address: customer.address,
      items: itemNames,
      billFee: deliveryExtraSum(sale.extras),
    })
    .from(sale)
    .leftJoin(customer, eq(sale.customerId, customer.id))
    .where(and(eq(sale.id, saleId), eq(sale.shopId, shopId)));
  if (!s) return null;
  const lines = await db
    .select({ itemId: saleItem.itemId, variantId: saleItem.variantId, name: saleItem.name, qty: saleItem.qty, unit: saleItem.unitName })
    .from(saleItem)
    .where(and(eq(saleItem.saleId, saleId), eq(saleItem.shopId, shopId)))
    .orderBy(asc(saleItem.id));
  return { saleId: s.id, receiptNo: s.receiptNo, customerId: s.customerId, name: s.name ?? "", phone: s.phone ?? "", address: s.address ?? "", items: s.items, lines, cod: s.due, billFee: s.billFee };
}

/** Deliveries made for one order (shown on the order page). */
export async function deliveriesForSale(shopId: string, saleId: string) {
  return db
    .select({ id: delivery.id, status: delivery.status, courier: delivery.courier, trackingNo: delivery.trackingNo, cod: delivery.cod, codSettledAt: delivery.codSettledAt })
    .from(delivery)
    .where(and(eq(delivery.shopId, shopId), eq(delivery.saleId, saleId)))
    .orderBy(desc(delivery.createdAt));
}

/** An order as the delivery form's order dropdown shows it. */
export type OrderPick = { id: string; receiptNo: number | null; customer: string | null; phone: string | null; total: number; due: number; items: string; createdAt: string; sent: DeliveryStatus | null };

/**
 * Orders to make a delivery from. Empty search → latest orders, ones not yet
 * sent first. Search matches receipt number, customer name / phone, or an item.
 */
export async function searchOrdersForDelivery(shopId: string, q: string): Promise<OrderPick[]> {
  const t = q.trim().slice(0, 60);
  const num = t.replace(/^#/, "").replace(/[၀-၉]/g, (d) => String(d.charCodeAt(0) - 0x1040));
  const like = `%${t.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
  const sent = sql<DeliveryStatus | null>`(select d.status from delivery d where d.sale_id = "sale"."id" and d.status <> 'cancelled' order by d.created_at desc limit 1)`;
  const rows = await db
    .select({ id: sale.id, receiptNo: sale.receiptNo, customer: customer.name, phone: customer.phone, total: sale.total, due: sale.due, items: itemNames, createdAt: sale.createdAt, sent })
    .from(sale)
    .leftJoin(customer, eq(sale.customerId, customer.id))
    .where(
      and(
        eq(sale.shopId, shopId),
        t
          ? or(
              /^\d{1,9}$/.test(num) ? eq(sale.receiptNo, Number(num)) : undefined,
              ilike(customer.name, like),
              ilike(customer.phone, like),
              sql`exists (select 1 from sale_item si where si.sale_id = "sale"."id" and si.name ilike ${like})`,
            )
          : sql`${sale.createdAt} > now() - interval '60 days'`,
      ),
    )
    .orderBy(...(t ? [] : [sql`${sent} is not null`]), desc(sale.createdAt))
    .limit(8);
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}

/** Recent deliveries that carry one product (for its detail page). */
export async function deliveriesForItem(shopId: string, itemId: string, limit = 8) {
  const has = sql`${delivery.lines} @> ${JSON.stringify([{ itemId }])}::jsonb`;
  const [rows, [sum]] = await Promise.all([
    db
      .select({ id: delivery.id, name: delivery.name, status: delivery.status, courier: delivery.courier, lines: delivery.lines, createdAt: delivery.createdAt })
      .from(delivery)
      .where(and(eq(delivery.shopId, shopId), has))
      .orderBy(desc(delivery.createdAt))
      .limit(limit),
    db
      .select({
        total: sql<number>`count(*)::int`,
        open: sql<number>`count(*) filter (where ${delivery.status} in ('pending','sent'))::int`,
      })
      .from(delivery)
      .where(and(eq(delivery.shopId, shopId), has)),
  ]);
  return {
    rows: rows.map(({ createdAt, ...r }) => ({ ...r, minutesAgo: Math.max(0, Math.round((Date.now() - createdAt.getTime()) / 60000)), qty: r.lines.filter((l) => l.itemId === itemId).reduce((a, l) => a + l.qty, 0) })),
    total: sum.total,
    open: sum.open,
  };
}
