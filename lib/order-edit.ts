import "server-only";
import type { Actor } from "./session";
import { canEditOrder } from "./permissions";
import { createHash } from "node:crypto";
import { and, eq, gte, inArray, lte } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  auditLog,
  catalogItem,
  customer,
  delivery,
  entry,
  itemVariant,
  payment,
  sale,
  saleItem,
  shift,
  shop,
  ticket,
  type PaymentMethod,
} from "@/lib/db/schema";
import { move, OperationError } from "@/lib/operations-store";
import { shopSettings } from "@/lib/shop-settings";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Line = { id: string | null; itemId: string; variantId: string | null; price: number; qty: number };
export type Edit = {
  version: string;
  note: string;
  changes?: { lines: Line[]; method: PaymentMethod; customerId: string | null; discount: number };
};

export async function readOrder(reader: Tx | typeof db, shopId: string, id: string) {
  const query = reader
    .select()
    .from(sale)
    .where(and(eq(sale.shopId, shopId), eq(sale.id, id)));
  const [bill] = await (reader === db ? query : query.for("update"));
  if (!bill) return null;
  const [lines, payments, refunds, sends, tickets, closed] = await Promise.all([
    reader
      .select()
      .from(saleItem)
      .where(and(eq(saleItem.shopId, shopId), eq(saleItem.saleId, id)))
      .orderBy(saleItem.id),
    reader
      .select()
      .from(payment)
      .where(and(eq(payment.shopId, shopId), eq(payment.saleId, id)))
      .orderBy(payment.id),
    reader
      .select({ id: entry.id })
      .from(entry)
      .where(and(eq(entry.shopId, shopId), eq(entry.saleId, id)))
      .limit(1),
    reader
      .select({ id: delivery.id })
      .from(delivery)
      .where(and(eq(delivery.shopId, shopId), eq(delivery.saleId, id)))
      .limit(1),
    reader
      .select({ id: ticket.id })
      .from(ticket)
      .where(and(eq(ticket.shopId, shopId), eq(ticket.saleId, id)))
      .limit(1),
    reader
      .select({ id: shift.id })
      .from(shift)
      .where(and(eq(shift.shopId, shopId), lte(shift.createdAt, bill.createdAt), gte(shift.closedAt, bill.createdAt)))
      .limit(1),
  ]);
  const pay = payments[0];
  const extras = bill.extras.reduce((sum, x) => sum + x.amount, 0);
  const reason = closed.length
    ? "ငွေစာရင်း ပိတ်ပြီးပါပြီ။"
    : refunds.length
      ? "ပြန်အပ် / လဲလှယ်ထားပါတယ်။"
      : sends.length || tickets.length
        ? "ပို့ဆောင်မှု သို့မဟုတ် Ticket နဲ့ ချိတ်ထားပါတယ်။"
        : bill.due || bill.dueAt || payments.length !== 1 || pay.kind !== "sale" || pay.fxCurrency || pay.amount !== bill.total
          ? "အကြွေး၊ နိုင်ငံခြားငွေ သို့မဟုတ် ငွေပေးချေမှု တစ်ကြိမ်တည်း မဟုတ်တဲ့ ဘေလ်ပါ။"
          : !lines.length ||
              lines.some((l) => !l.itemId || l.staffId || l.commission) ||
              lines.reduce((n, l) => n + l.price * l.qty, extras - bill.discount) !== bill.total ||
              lines.reduce((n, l) => n + l.cost * l.qty, 0) !== bill.cost
            ? "မူလပစ္စည်းစာရင်း မပြည့်စုံပါ သို့မဟုတ် ကော်မရှင် ပါပါတယ်။"
            : "";
  const version = createHash("sha256")
    .update(JSON.stringify([bill, lines, payments]))
    .digest("hex");
  return { bill, lines, pay, extras, version, reason };
}

function check(ok: unknown, message = "အော်ဒါ အချက်အလက် ပြန်စစ်ပါ။"): asserts ok {
  if (!ok) throw new OperationError(message);
}
const amount = (v: number) => Number.isSafeInteger(v) && v >= 0 && v <= 2_147_483_647;

export async function updateOrder(shopId: string, actor: Actor, id: string, edit: Edit) {
  check(typeof id === "string" && typeof edit?.note === "string" && edit.note.length <= 300);
  return db.transaction(async (tx) => {
    // Same lock order as checkout, refunds and closing the drawer.
    const [store] = await tx.select({ settings: shop.settings }).from(shop).where(eq(shop.id, shopId)).for("update");
    const old = await readOrder(tx, shopId, id);
    check(old && old.version === edit.version, "အော်ဒါ ပြောင်းထားပါတယ်။ စာမျက်နှာ ပြန်ဖွင့်ပါ။");
    const { bill, lines, pay, extras, reason } = old;
    const p = actor.perms;
    const denied = "ဒီအပိုင်းကို ပြင်ခွင့် မရှိပါ။";
    check(canEditOrder(p) && (p.editNote || edit.note === (bill.note ?? "")), denied);
    const note = p.editNote ? edit.note.trim() || null : bill.note;
    const where = and(eq(sale.id, id), eq(sale.shopId, shopId));
    const change = edit.changes;
    let total = bill.total;
    if (!change) {
      await tx.update(sale).set({ note }).where(where);
    } else {
      check(!reason, reason);
      const { customerId, method, discount } = change;
      check(p.editPayment || method === pay.method, denied);
      check(p.editCustomer || customerId === bill.customerId, denied);
      check(p.editDiscount || discount === bill.discount, denied);
      check(method === pay.method || shopSettings(store.settings).methods.includes(method));
      if (customerId !== null) {
        check(typeof customerId === "string");
        const [found] = await tx
          .select({ id: customer.id })
          .from(customer)
          .where(and(eq(customer.shopId, shopId), eq(customer.id, customerId)))
          .for("key share");
        check(found, "ဖောက်သည် မတွေ့ပါ။");
      }
      check(Array.isArray(change.lines) && change.lines.length && change.lines.length <= 300 && amount(discount));
      const items = new Set(lines.map((l) => l.itemId!));
      for (const l of change.lines) {
        check(
          typeof l?.itemId === "string" &&
            (l.variantId === null || typeof l.variantId === "string") &&
            amount(l.price) &&
            Number.isInteger(l.qty) &&
            l.qty > 0 &&
            l.qty <= 100000,
        );
        items.add(l.itemId);
      }
      const catalog = await tx
        .select()
        .from(catalogItem)
        .where(and(eq(catalogItem.shopId, shopId), inArray(catalogItem.id, [...items])))
        .for("update");
      const variants = await tx
        .select()
        .from(itemVariant)
        .where(and(eq(itemVariant.shopId, shopId), inArray(itemVariant.itemId, [...items])))
        .for("update");
      const remaining = new Map(lines.map((l) => [l.id, l]));
      const deltas = new Map<string, { itemId: string; variantId: string | null; qty: number }>();
      function adjust(itemId: string, variantId: string | null, qty: number) {
        const key = JSON.stringify([itemId, variantId]);
        deltas.set(key, { itemId, variantId, qty: (deltas.get(key)?.qty ?? 0) + qty });
      }
      for (const l of lines) adjust(l.itemId!, l.variantId, l.qty * l.unitFactor);
      let subtotal = 0,
        cost = 0,
        itemCount = 0;
      for (const { id: lineId, itemId, variantId, price, qty } of change.lines) {
        const item = catalog.find((i) => i.id === itemId);
        check(item, "ပစ္စည်း မတွေ့ပါ။");
        const original = lineId === null ? null : remaining.get(lineId);
        if (lineId !== null) {
          check(original && original.itemId === itemId && original.variantId === variantId);
          check(p.editQty || qty === original.qty, denied);
          check(p.editPrice || price === original.price, denied);
          remaining.delete(lineId);
          await tx.update(saleItem).set({ price, qty }).where(eq(saleItem.id, lineId));
        } else {
          const variant = variants.find((v) => v.itemId === itemId && v.id === variantId);
          check(
            item.kind === "product" &&
              (variant || (!item.options.length && variantId === null && !variants.some((v) => v.itemId === itemId))),
          );
          check(p.editItems && (p.editQty || qty === 1) && (p.editPrice || price === (variant?.price ?? item.price)), denied);
          const name = item.name + (variant ? " · " + variant.values.join(" / ") : "");
          await tx
            .insert(saleItem)
            .values({ shopId, saleId: id, itemId, variantId, name, price, qty, unitName: item.unit, cost: item.cost });
        }
        adjust(itemId, variantId, -qty * (original?.unitFactor ?? 1));
        subtotal += qty * price;
        cost += qty * (original?.cost ?? item.cost);
        itemCount += qty;
      }
      total = subtotal - discount + extras;
      check(
        amount(subtotal) && discount <= subtotal && total > 0 && amount(total) && amount(cost),
        "စုစုပေါင်းနဲ့ လျှော့ဈေး ပြန်စစ်ပါ။",
      );
      check(p.editItems || !remaining.size, denied);
      if (remaining.size) await tx.delete(saleItem).where(inArray(saleItem.id, [...remaining.keys()]));
      for (const { itemId, variantId, qty } of deltas.values()) {
        if (!qty || catalog.find((i) => i.id === itemId)?.kind === "service") continue;
        check(amount(Math.abs(qty)));
        await move(tx, shopId, itemId, variantId, qty, qty > 0 ? "return" : "sale", "အော်ဒါ ပြင်ဆင်မှု", actor.name, undefined, id);
      }
      await tx.update(sale).set({ total, cost, discount, itemCount, customerId, note }).where(where);
      await tx.update(payment).set({ amount: total, method, customerId }).where(eq(payment.id, pay.id));
    }
    await tx
      .insert(auditLog)
      .values({
        shopId,
        actorId: actor.kind === "owner" ? actor.id : null,
        actorName: actor.name,
        action: "order.edited",
        detail: {
          editorId: actor.id,
          saleId: id,
          before: bill.total,
          after: total,
          oldMethod: pay?.method ?? null,
          method: change?.method ?? pay?.method ?? null,
        },
      });
  });
}
