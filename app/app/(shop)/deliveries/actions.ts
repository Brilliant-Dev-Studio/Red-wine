"use server";

import { and, asc, eq, sql } from "drizzle-orm";
import { refreshShop as refresh } from "@/lib/session";
import { db } from "@/lib/db";
import { customer, delivery, FEE_BY, sale, saleItem, type DeliveryEvent, type DeliveryStatus, type FeeBy } from "@/lib/db/schema";
import { deliveryPrefill, searchOrdersForDelivery, type DeliveryPrefill, type OrderPick } from "@/lib/deliveries-data";
import { requireShop } from "@/lib/session";

export type DeliveryInput = {
  id: string | null;
  saleId: string | null;
  customerId: string | null;
  name: string;
  phone: string;
  address: string;
  /** Free-text extra ("+ လက်ဆောင်ထုပ်"), shown after the order's items. */
  items: string;
  courier: string;
  courierPhone: string;
  trackingNo: string;
  cod: number;
  fee: number;
  feeBy: FeeBy;
  note: string;
  /** New deliveries only: already handed to the courier. */
  sentNow: boolean;
};

type Result = { ok: true } | { ok: false; error: string; field?: string };

const clean = (s: string, max: number) => s.trim().replace(/\s+/g, " ").slice(0, max) || null;
const cleanBlock = (s: string, max: number) => s.trim().slice(0, max) || null;
const phoneOf = (s: string) => s.replace(/[^\d+]/g, "").slice(0, 20) || null;
const kyat = (n: number) => (Number.isFinite(n) ? Math.max(0, Math.min(100_000_000, Math.round(n))) : 0);
const event = (s: DeliveryEvent["s"], by: string): DeliveryEvent => ({ s, at: new Date().toISOString(), by });

/** The order dropdown in the delivery form. */
export async function findOrders(q: string): Promise<OrderPick[]> {
  const { shop } = await requireShop();
  return searchOrdersForDelivery(shop.id, String(q ?? ""));
}

/** Recipient, items and COD of the chosen order. */
export async function orderForDelivery(saleId: string): Promise<DeliveryPrefill | null> {
  const { shop } = await requireShop();
  return /^[0-9a-f-]{36}$/i.test(saleId) ? deliveryPrefill(shop.id, saleId) : null;
}

export async function saveDelivery(input: DeliveryInput): Promise<Result> {
  const { shop, actor } = await requireShop();
  if (!input.saleId) return { ok: false, error: "ဘယ်အော်ဒါကို ပို့မလဲ — အော်ဒါ ရွေးပါ။", field: "sale" };
  const name = clean(input.name, 80);
  if (!name) return { ok: false, error: "လက်ခံသူ နာမည် ထည့်ပါ။", field: "name" };
  const phone = phoneOf(input.phone);
  if (!phone) return { ok: false, error: "လက်ခံသူ ဖုန်း ထည့်ပါ။", field: "phone" };

  // Every delivery comes from an order of this shop; its items are the order's lines.
  const [[s], c, lines] = await Promise.all([
    db.select({ id: sale.id }).from(sale).where(and(eq(sale.id, input.saleId), eq(sale.shopId, shop.id))),
    input.customerId ? db.select({ id: customer.id }).from(customer).where(and(eq(customer.id, input.customerId), eq(customer.shopId, shop.id))) : [],
    db
      .select({ itemId: saleItem.itemId, variantId: saleItem.variantId, name: saleItem.name, qty: saleItem.qty, unit: saleItem.unitName })
      .from(saleItem)
      .where(and(eq(saleItem.saleId, input.saleId), eq(saleItem.shopId, shop.id)))
      .orderBy(asc(saleItem.id)),
  ]);
  if (!s) return { ok: false, error: "ဒီအော်ဒါကို ရှာမတွေ့ပါ။", field: "sale" };
  const extra = cleanBlock(input.items, 400);
  const summary = [...lines.map((l) => (l.qty > 1 ? `${l.name} ×${l.qty}` : l.name)), ...(extra ? [extra] : [])].join("၊ ");

  const values = {
    saleId: s.id,
    customerId: c.length ? input.customerId : null,
    name,
    phone,
    address: cleanBlock(input.address, 300),
    items: summary.slice(0, 600) || null,
    lines,
    courier: clean(input.courier, 60),
    courierPhone: phoneOf(input.courierPhone),
    trackingNo: clean(input.trackingNo, 60),
    cod: kyat(input.cod),
    fee: kyat(input.fee),
    feeBy: (FEE_BY as readonly string[]).includes(input.feeBy) ? input.feeBy : ("rider" as const),
    note: cleanBlock(input.note, 300),
    updatedAt: new Date(),
  };

  if (input.id) {
    const done = await db
      .update(delivery)
      .set(values)
      .where(and(eq(delivery.id, input.id), eq(delivery.shopId, shop.id)))
      .returning({ id: delivery.id });
    if (!done.length) return { ok: false, error: "ဒီပို့ဆောင်မှုကို ရှာမတွေ့ပါ။" };
  } else {
    const status: DeliveryStatus = input.sentNow ? "sent" : "pending";
    await db.insert(delivery).values({ ...values, shopId: shop.id, status, history: [event(status, actor.name)] });
  }
  refresh();
  return { ok: true };
}

/** Which status can follow which (and the undo steps back). */
const MOVES: Record<DeliveryStatus, DeliveryStatus[]> = {
  pending: ["sent", "cancelled"],
  sent: ["delivered", "returned", "pending"],
  delivered: ["sent"],
  returned: ["pending", "cancelled"],
  cancelled: ["pending"],
};

export async function setDeliveryStatus(id: string, to: DeliveryStatus): Promise<Result> {
  const { shop, actor } = await requireShop();
  const [d] = await db.select({ status: delivery.status }).from(delivery).where(and(eq(delivery.id, id), eq(delivery.shopId, shop.id)));
  if (!d) return { ok: false, error: "ရှာမတွေ့ပါ။" };
  if (!MOVES[d.status].includes(to)) return { ok: false, error: "ဒီအဆင့်ကို မပြောင်းနိုင်ပါ။" };
  await db
    .update(delivery)
    .set({
      status: to,
      // Undoing "delivered" also undoes a COD hand-over recorded on it.
      ...(to !== "delivered" ? { codSettledAt: null } : {}),
      history: sql`${delivery.history} || ${JSON.stringify([event(to, actor.name)])}::jsonb`,
      updatedAt: new Date(),
    })
    .where(and(eq(delivery.id, id), eq(delivery.shopId, shop.id), eq(delivery.status, d.status)));
  refresh();
  return { ok: true };
}

/** The courier handed over the COD cash (or undo that). */
export async function settleCod(id: string, settled: boolean): Promise<Result> {
  const { shop, actor } = await requireShop();
  const done = await db
    .update(delivery)
    .set({
      codSettledAt: settled ? new Date() : null,
      history: settled ? sql`${delivery.history} || ${JSON.stringify([event("cod", actor.name)])}::jsonb` : delivery.history,
      updatedAt: new Date(),
    })
    .where(and(eq(delivery.id, id), eq(delivery.shopId, shop.id), eq(delivery.status, "delivered"), sql`${delivery.cod} > 0`))
    .returning({ id: delivery.id });
  if (!done.length) return { ok: false, error: "ရောက်ပြီး COD ရှိတဲ့ ပို့ဆောင်မှုမှာပဲ မှတ်လို့ရပါတယ်။" };
  refresh();
  return { ok: true };
}
