import "server-only";
import { and, asc, desc, eq, ne, or, sql, type SQL } from "drizzle-orm";
import { db } from "./db";
import { catalogItem, itemVariant, shop, stockTransfer, stockTransferLine, type TransferStatus } from "./db/schema";

/*
 * Stock transfers between an owner's shops (main and branches). Each shop
 * has its own copy of the catalogue, so a line is matched to the receiving
 * shop's item by barcode first, then by name (and variant values).
 */

type Db = typeof db;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export type FamilyShop = { id: string; name: string; main: boolean; suspended: boolean };

/** All shops on the same owner login, main first. */
export async function familyOf(s: { id: string; ownerId: string }): Promise<FamilyShop[]> {
  const rows = await db
    .select({ id: shop.id, name: shop.name, parentId: shop.parentId, status: shop.status, createdAt: shop.createdAt })
    .from(shop)
    .where(eq(shop.ownerId, s.ownerId))
    .orderBy(asc(shop.createdAt));
  return rows
    .map((r) => ({ id: r.id, name: r.name, main: !r.parentId, suspended: r.status === "suspended" }))
    .sort((a, b) => Number(b.main) - Number(a.main));
}

export const TRANSFER_TABS = ["incoming", "outgoing", "history"] as const;
export type TransferTab = (typeof TRANSFER_TABS)[number];
export const isTransferTab = (v: unknown): v is TransferTab => (TRANSFER_TABS as readonly unknown[]).includes(v);
export const TRANSFERS_PAGE = 20;

export type TransferRow = {
  id: string;
  no: number;
  status: TransferStatus;
  incoming: boolean;
  /** The other shop's name. */
  other: string;
  totalQty: number;
  totalCost: number;
  lines: number;
  preview: string;
  sentBy: string;
  sentAt: string;
  doneAt: string | null;
  /** Received less than sent (base units), once received. */
  short: number;
};

export async function listTransfers(shopId: string, tab: TransferTab, page: number, q: Db | Tx = db) {
  const mine = or(eq(stockTransfer.fromShopId, shopId), eq(stockTransfer.toShopId, shopId))!;
  const where: Record<TransferTab, SQL> = {
    incoming: and(eq(stockTransfer.toShopId, shopId), eq(stockTransfer.status, "sent"))!,
    outgoing: and(eq(stockTransfer.fromShopId, shopId), eq(stockTransfer.status, "sent"))!,
    history: and(mine, ne(stockTransfer.status, "sent"))!,
  };
  const other = sql<string>`(select s.name from shop s where s.id = case when "stock_transfer"."from_shop_id" = ${shopId} then "stock_transfer"."to_shop_id" else "stock_transfer"."from_shop_id" end)`;
  const [rows, counts] = await Promise.all([
    q
      .select({
        id: stockTransfer.id,
        no: stockTransfer.no,
        status: stockTransfer.status,
        toShopId: stockTransfer.toShopId,
        other,
        totalQty: stockTransfer.totalQty,
        totalCost: stockTransfer.totalCost,
        sentBy: stockTransfer.sentBy,
        sentAt: stockTransfer.sentAt,
        receivedAt: stockTransfer.receivedAt,
        cancelledAt: stockTransfer.cancelledAt,
        lines: sql<number>`(select count(*)::int from stock_transfer_line l where l.transfer_id = "stock_transfer"."id")`,
        preview: sql<string>`(select string_agg(l.name || coalesce(' (' || l.variant || ')', '') || ' ×' || l.qty, '၊ ' order by l.sort) from (select * from stock_transfer_line l2 where l2.transfer_id = "stock_transfer"."id" order by l2.sort limit 3) l)`,
        short: sql<number>`(select coalesce(sum(l.qty - l.received_qty), 0)::int from stock_transfer_line l where l.transfer_id = "stock_transfer"."id" and l.received_qty is not null)`,
      })
      .from(stockTransfer)
      .where(where[tab])
      .orderBy(desc(stockTransfer.sentAt), desc(stockTransfer.no))
      .limit(TRANSFERS_PAGE + 1)
      .offset((page - 1) * TRANSFERS_PAGE),
    q
      .select({
        incoming: sql<number>`count(*) filter (where ${stockTransfer.toShopId} = ${shopId} and ${stockTransfer.status} = 'sent')::int`,
        outgoing: sql<number>`count(*) filter (where ${stockTransfer.fromShopId} = ${shopId} and ${stockTransfer.status} = 'sent')::int`,
        onTheWayCost: sql<number>`coalesce(sum(${stockTransfer.totalCost}) filter (where ${stockTransfer.fromShopId} = ${shopId} and ${stockTransfer.status} = 'sent'), 0)::int`,
      })
      .from(stockTransfer)
      .where(mine),
  ]);
  const list: TransferRow[] = rows.slice(0, TRANSFERS_PAGE).map((r) => ({
    id: r.id,
    no: r.no,
    status: r.status,
    incoming: r.toShopId === shopId,
    other: r.other ?? "—",
    totalQty: r.totalQty,
    totalCost: r.totalCost,
    lines: r.lines,
    preview: r.preview ?? "",
    sentBy: r.sentBy,
    sentAt: r.sentAt.toISOString(),
    doneAt: (r.receivedAt ?? r.cancelledAt)?.toISOString() ?? null,
    short: r.short,
  }));
  return { rows: list, more: rows.length > TRANSFERS_PAGE, counts: counts[0] ?? { incoming: 0, outgoing: 0, onTheWayCost: 0 } };
}

/** Transfers waiting for this shop to receive (for the header bell). */
export async function incomingTransfers(shopId: string, q: Db | Tx = db) {
  return q
    .select({
      id: stockTransfer.id,
      no: stockTransfer.no,
      totalQty: stockTransfer.totalQty,
      sentAt: stockTransfer.sentAt,
      from: sql<string>`(select s.name from shop s where s.id = "stock_transfer"."from_shop_id")`,
    })
    .from(stockTransfer)
    .where(and(eq(stockTransfer.toShopId, shopId), eq(stockTransfer.status, "sent")))
    .orderBy(asc(stockTransfer.sentAt));
}

/* ---------- matching a line to the receiving shop's catalogue ---------- */

export type MatchLine = { name: string; variant: string | null; barcode: string | null };
export type Match = { itemId: string; variantId: string | null; name: string; variant: string | null; stock: number };

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

/** For each line, the receiving shop's item / variant it lands on, or null. */
export async function matchLines(q: Db | Tx, toShopId: string, lines: MatchLine[]): Promise<(Match | null)[]> {
  if (!lines.length) return [];
  const [items, variants] = await Promise.all([
    q
      .select({ id: catalogItem.id, name: catalogItem.name, barcode: catalogItem.barcode, options: catalogItem.options, stock: catalogItem.stock })
      .from(catalogItem)
      .where(and(eq(catalogItem.shopId, toShopId), eq(catalogItem.kind, "product"))),
    q.select({ id: itemVariant.id, itemId: itemVariant.itemId, values: itemVariant.values, barcode: itemVariant.barcode, stock: itemVariant.stock }).from(itemVariant).where(eq(itemVariant.shopId, toShopId)),
  ]);
  const plain = items.filter((i) => !i.options.length);
  const withOptions = items.filter((i) => i.options.length);
  const plainByBarcode = new Map(plain.filter((i) => i.barcode).map((i) => [i.barcode!, i]));
  const plainByName = new Map(plain.map((i) => [norm(i.name), i]));
  const optByName = new Map(withOptions.map((i) => [norm(i.name), i]));
  const itemById = new Map(items.map((i) => [i.id, i]));
  const varByBarcode = new Map(variants.filter((v) => v.barcode).map((v) => [v.barcode!, v]));

  return lines.map((l) => {
    if (l.variant) {
      const byCode = l.barcode ? varByBarcode.get(l.barcode) : undefined;
      if (byCode) {
        const it = itemById.get(byCode.itemId)!;
        return { itemId: it.id, variantId: byCode.id, name: it.name, variant: byCode.values.join(" / "), stock: byCode.stock };
      }
      const it = optByName.get(norm(l.name));
      if (!it) return null;
      const v = variants.find((x) => x.itemId === it.id && norm(x.values.join(" / ")) === norm(l.variant!));
      return v ? { itemId: it.id, variantId: v.id, name: it.name, variant: v.values.join(" / "), stock: v.stock } : null;
    }
    const it = (l.barcode ? plainByBarcode.get(l.barcode) : undefined) ?? plainByName.get(norm(l.name));
    return it ? { itemId: it.id, variantId: null, name: it.name, variant: null, stock: it.stock ?? 0 } : null;
  });
}

/* ---------- one transfer ---------- */

export type TransferDetail = NonNullable<Awaited<ReturnType<typeof getTransfer>>>;

/** A transfer this shop sent or receives, with its lines (and, while on the way to this shop, where each lands). */
export async function getTransfer(shopId: string, id: string, q: Db | Tx = db) {
  const [t] = await q
    .select({
      id: stockTransfer.id,
      no: stockTransfer.no,
      status: stockTransfer.status,
      fromShopId: stockTransfer.fromShopId,
      toShopId: stockTransfer.toShopId,
      fromName: sql<string>`(select s.name from shop s where s.id = "stock_transfer"."from_shop_id")`,
      toName: sql<string>`(select s.name from shop s where s.id = "stock_transfer"."to_shop_id")`,
      note: stockTransfer.note,
      totalQty: stockTransfer.totalQty,
      totalCost: stockTransfer.totalCost,
      sentBy: stockTransfer.sentBy,
      sentAt: stockTransfer.sentAt,
      receivedBy: stockTransfer.receivedBy,
      receivedAt: stockTransfer.receivedAt,
      receiveNote: stockTransfer.receiveNote,
      cancelledBy: stockTransfer.cancelledBy,
      cancelledAt: stockTransfer.cancelledAt,
    })
    .from(stockTransfer)
    .where(and(eq(stockTransfer.id, id), or(eq(stockTransfer.fromShopId, shopId), eq(stockTransfer.toShopId, shopId))));
  if (!t) return null;

  const lines = await q
    .select({
      id: stockTransferLine.id,
      fromItemId: stockTransferLine.fromItemId,
      name: stockTransferLine.name,
      variant: stockTransferLine.variant,
      barcode: stockTransferLine.barcode,
      unit: stockTransferLine.unit,
      qty: stockTransferLine.qty,
      unitCost: stockTransferLine.unitCost,
      receivedQty: stockTransferLine.receivedQty,
      imageUrl: catalogItem.imageUrl,
    })
    .from(stockTransferLine)
    .leftJoin(catalogItem, eq(stockTransferLine.fromItemId, catalogItem.id))
    .where(eq(stockTransferLine.transferId, t.id))
    .orderBy(asc(stockTransferLine.sort));

  const incoming = t.toShopId === shopId;
  const matches = incoming && t.status === "sent" ? await matchLines(q, shopId, lines) : lines.map(() => null);

  return {
    ...t,
    incoming,
    sentAt: t.sentAt.toISOString(),
    receivedAt: t.receivedAt?.toISOString() ?? null,
    cancelledAt: t.cancelledAt?.toISOString() ?? null,
    lines: lines.map((l, i) => ({ ...l, match: matches[i], canCreate: !!l.fromItemId })),
  };
}
