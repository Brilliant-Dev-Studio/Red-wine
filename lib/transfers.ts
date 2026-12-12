import "server-only";

import { and, eq, inArray, sql } from "drizzle-orm";
import { copyItemTo } from "./branch-copy";
import { db } from "./db";
import { catalogItem, itemVariant, shop, stockMove, stockTransfer, stockTransferLine } from "./db/schema";
import { matchLines } from "./transfers-data";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type TransferResult = { ok: true; id: string } | { ok: false; error: string };

export class TransferError extends Error {}
export type TransferShop = { id: string; ownerId: string };
export type TransferActor = { name: string };

const MAX_LINES = 200;
const MAX_QTY = 10_000_000;
const isInt = (n: unknown, min: number, max: number): n is number => typeof n === "number" && Number.isInteger(n) && n >= min && n <= max;
const isId = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
const tag = (no: number) => `လွှဲစာ #${String(no).padStart(4, "0")}`;

export function fail(e: unknown, where: string): { ok: false; error: string } {
  if (e instanceof TransferError) return { ok: false, error: e.message };
  console.error(where, e);
  return { ok: false, error: "မသိမ်းနိုင်ပါ။ ထပ်စမ်းကြည့်ပါ။" };
}

/** Add (or take, with a negative change) stock on one item / variant, with a history row. */
async function moveStock(
  tx: Tx,
  o: { shopId: string; itemId: string; variantId: string | null; change: number; reason: "transfer_out" | "transfer_in"; unitCost: number; note: string; setCostIfZero?: boolean },
) {
  const [item] = await tx
    .select({ id: catalogItem.id, stock: catalogItem.stock, kind: catalogItem.kind, options: catalogItem.options, cost: catalogItem.cost, name: catalogItem.name })
    .from(catalogItem)
    .where(and(eq(catalogItem.id, o.itemId), eq(catalogItem.shopId, o.shopId)))
    .for("update");
  if (!item || item.kind !== "product") throw new TransferError("ပစ္စည်း တစ်ခု မတွေ့တော့ပါ။ စာမျက်နှာ ပြန်ဖွင့်ပါ။");
  let cur: number;
  if (o.variantId) {
    const [v] = await tx.select({ stock: itemVariant.stock }).from(itemVariant).where(and(eq(itemVariant.id, o.variantId), eq(itemVariant.itemId, item.id))).for("update");
    if (!v) throw new TransferError(`${item.name}: variant မတွေ့တော့ပါ။`);
    cur = v.stock;
  } else {
    if (item.options.length) throw new TransferError(`${item.name}: variant ရွေးပါ။`);
    cur = item.stock ?? 0;
  }
  const next = cur + o.change;
  if (next < 0) throw new TransferError(`${item.name}: လက်ကျန် ${cur} ပဲ ရှိပါတယ်။`);
  const cost = o.setCostIfZero && !item.cost && o.unitCost ? { cost: o.unitCost } : {};
  if (o.variantId) {
    await tx.update(itemVariant).set({ stock: next }).where(eq(itemVariant.id, o.variantId));
    await tx.update(catalogItem).set({ stock: sql`coalesce(${catalogItem.stock}, 0) + ${o.change}`, ...cost }).where(eq(catalogItem.id, item.id));
  } else {
    await tx.update(catalogItem).set({ stock: next, ...cost }).where(eq(catalogItem.id, item.id));
  }
  await tx.insert(stockMove).values({ shopId: o.shopId, itemId: item.id, variantId: o.variantId, change: o.change, after: next, reason: o.reason, unitCost: o.unitCost, note: o.note });
  return item;
}

/* ---------- send ---------- */

export type SendInput = { toShopId: string; note: string; lines: { itemId: string; variantId: string | null; qty: number }[] };

/** Take the stock off this shop and put it "on the way" to another of the owner's shops. */
export async function sendTransferIn(tx: Tx, from: TransferShop, actor: TransferActor, input: SendInput): Promise<string> {
  if (!isId(input.toShopId) || input.toShopId === from.id) throw new TransferError("ပို့မယ့် ဆိုင် ရွေးပါ။");
  if (!Array.isArray(input.lines) || !input.lines.length) throw new TransferError("ပစ္စည်း ထည့်ပါ။");
  if (input.lines.length > MAX_LINES) throw new TransferError(`တစ်ခါမှာ ${MAX_LINES} မျိုးအထိပဲ ရပါတယ်။`);

  // One line per item / variant.
  const merged = new Map<string, { itemId: string; variantId: string | null; qty: number }>();
  for (const l of input.lines) {
    if (!isId(l.itemId) || (l.variantId !== null && !isId(l.variantId)) || !isInt(l.qty, 1, MAX_QTY)) throw new TransferError("အရေအတွက် မှန်အောင် ထည့်ပါ။");
    const key = `${l.itemId}:${l.variantId ?? ""}`;
    const prev = merged.get(key);
    merged.set(key, { ...l, qty: (prev?.qty ?? 0) + l.qty });
  }
  const note = input.note.trim().slice(0, 300) || null;

  const [to] = await tx.select({ id: shop.id, name: shop.name, status: shop.status }).from(shop).where(and(eq(shop.id, input.toShopId), eq(shop.ownerId, from.ownerId)));
  if (!to) throw new TransferError("ပို့မယ့် ဆိုင် မတွေ့ပါ။");
  if (to.status === "suspended") throw new TransferError(`${to.name} က ပိတ်ထားပါတယ်။`);

  // Numbers run per owner; the lock keeps two sends from taking the same one.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`transfer:${from.ownerId}`}))`);
  const [{ next }] = await tx.select({ next: sql<number>`coalesce(max(${stockTransfer.no}), 0)::int + 1` }).from(stockTransfer).where(eq(stockTransfer.ownerId, from.ownerId));
  const label = `${tag(next)} → ${to.name}`;

  const lines = [...merged.values()];
  const ids = [...new Set(lines.map((l) => l.itemId))];
  const vids = lines.map((l) => l.variantId).filter((v): v is string => !!v);
  const [items, variants] = await Promise.all([
    tx.select({ id: catalogItem.id, name: catalogItem.name, unit: catalogItem.unit, barcode: catalogItem.barcode, cost: catalogItem.cost }).from(catalogItem).where(and(inArray(catalogItem.id, ids), eq(catalogItem.shopId, from.id))),
    vids.length ? tx.select({ id: itemVariant.id, values: itemVariant.values, barcode: itemVariant.barcode }).from(itemVariant).where(inArray(itemVariant.id, vids)) : Promise.resolve([]),
  ]);
  const itemOf = new Map(items.map((i) => [i.id, i]));
  const varOf = new Map(variants.map((v) => [v.id, v]));

  const rows: (typeof stockTransferLine.$inferInsert)[] = [];
  let totalQty = 0;
  let totalCost = 0;
  for (const [i, l] of lines.entries()) {
    const it = itemOf.get(l.itemId);
    if (!it) throw new TransferError("ပစ္စည်း တစ်ခု မတွေ့တော့ပါ။ စာမျက်နှာ ပြန်ဖွင့်ပါ။");
    const v = l.variantId ? varOf.get(l.variantId) : null;
    await moveStock(tx, { shopId: from.id, itemId: l.itemId, variantId: l.variantId, change: -l.qty, reason: "transfer_out", unitCost: it.cost, note: label });
    rows.push({
      transferId: "",
      fromItemId: it.id,
      fromVariantId: l.variantId,
      name: it.name,
      variant: v ? v.values.join(" / ") : null,
      barcode: (v ? v.barcode : it.barcode) || null,
      unit: it.unit,
      qty: l.qty,
      unitCost: it.cost,
      sort: i,
    });
    totalQty += l.qty;
    totalCost += l.qty * it.cost;
  }

  const [t] = await tx
    .insert(stockTransfer)
    .values({ ownerId: from.ownerId, no: next, fromShopId: from.id, toShopId: to.id, note, totalQty, totalCost, sentBy: actor.name })
    .returning({ id: stockTransfer.id });
  await tx.insert(stockTransferLine).values(rows.map((r) => ({ ...r, transferId: t.id })));
  return t.id;
}

/* ---------- receive ---------- */

export type ReceiveInput = { id: string; note: string; lines: { lineId: string; qty: number }[] };

/**
 * Add what arrived to this shop. Lines with no matching item here get a copy
 * of the sender's item first. Less than sent is kept on the transfer as short.
 */
export async function receiveTransferIn(tx: Tx, here: TransferShop, actor: TransferActor, input: ReceiveInput): Promise<void> {
  if (!isId(input.id) || !Array.isArray(input.lines)) throw new TransferError("မှားနေပါတယ်။");
  const got = new Map(input.lines.map((l) => [l.lineId, l.qty]));
  const note = input.note.trim().slice(0, 300) || null;

  const [t] = await tx
    .select({ id: stockTransfer.id, no: stockTransfer.no, status: stockTransfer.status, fromName: sql<string>`(select s.name from shop s where s.id = "stock_transfer"."from_shop_id")` })
    .from(stockTransfer)
    .where(and(eq(stockTransfer.id, input.id), eq(stockTransfer.toShopId, here.id)))
    .for("update");
  if (!t) throw new TransferError("လွှဲစာ မတွေ့ပါ။");
  if (t.status !== "sent") throw new TransferError(t.status === "received" ? "လက်ခံပြီးသားပါ။" : "ပို့တဲ့ဆိုင်က ပယ်ဖျက်ထားပါတယ်။");

  const lines = await tx.select().from(stockTransferLine).where(eq(stockTransferLine.transferId, t.id)).orderBy(stockTransferLine.sort);
  const matches = await matchLines(tx, here.id, lines);
  const label = `${tag(t.no)} ← ${t.fromName}`;

  for (const [i, l] of lines.entries()) {
    const qty = got.has(l.id) ? got.get(l.id)! : l.qty;
    if (!isInt(qty, 0, l.qty)) throw new TransferError(`${l.name}: ရောက်တဲ့ အရေအတွက်က 0 ကနေ ${l.qty} ကြား ဖြစ်ရမယ်။`);
    let target = matches[i] ? { itemId: matches[i]!.itemId, variantId: matches[i]!.variantId } : null;
    if (!target && qty > 0) {
      // Not in this shop yet: copy the sender's item over (stock 0), then add.
      const copy = l.fromItemId ? await copyItemTo(tx, l.fromItemId, here.id) : null;
      const variantId = copy && l.variant ? (copy.variants.get(l.variant) ?? null) : null;
      if (!copy || (l.variant && !variantId)) throw new TransferError(`${l.name}${l.variant ? ` (${l.variant})` : ""}: ဒီဆိုင်မှာ မရှိသေးလို့ ပစ္စည်း စာရင်းထဲ အရင် ထည့်ပြီးမှ လက်ခံပါ။`);
      target = { itemId: copy.itemId, variantId };
    }
    if (target && qty > 0) {
      await moveStock(tx, { shopId: here.id, ...target, change: qty, reason: "transfer_in", unitCost: l.unitCost, note: label, setCostIfZero: true });
    }
    await tx
      .update(stockTransferLine)
      .set({ receivedQty: qty, toItemId: target?.itemId ?? null, toVariantId: target?.variantId ?? null })
      .where(eq(stockTransferLine.id, l.id));
  }

  await tx.update(stockTransfer).set({ status: "received", receivedBy: actor.name, receivedAt: new Date(), receiveNote: note }).where(eq(stockTransfer.id, t.id));
}

/* ---------- cancel ---------- */

/** The sender takes a transfer back while it is on the way; the stock returns. */
export async function cancelTransferIn(tx: Tx, here: TransferShop, actor: TransferActor, id: string): Promise<void> {
  if (!isId(id)) throw new TransferError("မှားနေပါတယ်။");
  const [t] = await tx
    .select({ id: stockTransfer.id, no: stockTransfer.no, status: stockTransfer.status })
    .from(stockTransfer)
    .where(and(eq(stockTransfer.id, id), eq(stockTransfer.fromShopId, here.id)))
    .for("update");
  if (!t) throw new TransferError("လွှဲစာ မတွေ့ပါ။");
  if (t.status !== "sent") throw new TransferError(t.status === "received" ? "လက်ခံပြီးသွားလို့ ပယ်လို့ မရတော့ပါ။" : "ပယ်ပြီးသားပါ။");
  const lines = await tx.select().from(stockTransferLine).where(eq(stockTransferLine.transferId, t.id));
  for (const l of lines) {
    // An item deleted since sending can't take its stock back; the rest can.
    if (!l.fromItemId || (l.variant && !l.fromVariantId)) continue;
    await moveStock(tx, { shopId: here.id, itemId: l.fromItemId, variantId: l.fromVariantId, change: l.qty, reason: "transfer_in", unitCost: l.unitCost, note: `${tag(t.no)} ပယ်ဖျက်` });
  }
  await tx.update(stockTransfer).set({ status: "cancelled", cancelledBy: actor.name, cancelledAt: new Date() }).where(eq(stockTransfer.id, t.id));
}
