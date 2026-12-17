import "server-only";

import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";

import {
  appointment,
  catalogItem,
  customer,
  itemUnit,
  itemVariant,
  payment,
  PAYMENT_METHODS,
  pendingBill,
  sale,
  saleItem,
  shop as shopTable,
  staff,
  stockMove,
  ticket,
  type PaymentMethod,
} from "@/lib/db/schema";
import { has, type Actor } from "@/lib/session";
import { fxValue, money } from "@/lib/currency";
import { shopMoney, shopSettings } from "@/lib/shop-settings";

export type CartLine = { itemId: string; variantId: string | null; unitId: string | null; qty: number; staffId?: string | null };

export type CheckoutInput = {
  lines: CartLine[];
  discount: number;
  customerId: string | null;
  newCustomer: { name: string; phone: string } | null;
  method: PaymentMethod;
  /** Money taken now. Less than the total → the rest is credit (needs a customer). */
  paid: number;
  /** Open queue ticket this sale settles, if any. */
  ticketId?: string | null;
  /** Open pending bill this sale settles, if any. */
  pendingId?: string | null;
  /** Tip on top of the total (not revenue) and the staff member it goes to. */
  tip?: number;
  tipStaffId?: string | null;
  /** Extra charges on the bill (delivery, packing …), added to the total. */
  extras?: { label: string; amount: number; delivery?: boolean }[];
  note?: string;
  /**
   * Cash handed over in another currency the shop takes (smallest units of
   * that currency). The server converts it at the shop's saved rate; `paid`
   * is then only the shop-currency cash added on top.
   */
  fx?: { code: string; amount: number } | null;
};

/** Foreign cash on a sale, as recorded. */
export type SaleFx = { code: string; amount: number; rate: number; value: number; change: number };

export type CheckoutResult =
  | {
      ok: true;
      saleId: string;
      receiptNo: number;
      at: string;
      lines: { name: string; qty: number; unit: string; price: number; staff: string | null }[];
      subtotal: number;
      discount: number;
      total: number;
      paid: number;
      due: number;
      method: PaymentMethod;
      customer: string | null;
      tip: number;
      tipStaff: string | null;
      extras: { label: string; amount: number }[];
      note: string | null;
      fx: SaleFx | null;
    }
  | { ok: false; error: string };

const isInt = (n: unknown, min: number, max: number) => typeof n === "number" && Number.isInteger(n) && n >= min && n <= max;

class SaleError extends Error {}

/**
 * Record a sale. Prices, costs and stock come from the database (never the
 * client); stock rows are locked so two tills can't sell the last unit twice.
 */
export async function recordSale(
  { shop, actor }: { shop: typeof shopTable.$inferSelect; actor: Actor },
  input: CheckoutInput,
  mobile?: { id: string; currency: string; expected: number }
): Promise<CheckoutResult> {
  const lines = (input.lines ?? []).filter((l) => l && isInt(l.qty, 1, 100_000));
  if (!lines.length) return { ok: false, error: "ခြင်းထဲမှာ ပစ္စည်း မရှိပါ။" };
  if (lines.length > 300) return { ok: false, error: "တစ်ခါတည်း ပစ္စည်း ၃၀၀ ထက် မရောင်းနိုင်ပါ။" };
  if (!PAYMENT_METHODS.includes(input.method)) return { ok: false, error: "ငွေပေးချေမှု နည်းလမ်း မှားနေပါတယ်။" };
  if (!isInt(input.discount, 0, 1_000_000_000)) return { ok: false, error: "လျှော့ဈေး မှန်အောင် ထည့်ပါ။" };
  if (input.discount > 0 && !has(actor, "discount")) return { ok: false, error: "လျှော့ဈေး ပေးခွင့် မရှိပါ။ ဆိုင်ရှင်ကို မေးပါ။" };
  if (!isInt(input.paid, 0, 1_000_000_000)) return { ok: false, error: "ပေးငွေ မှန်အောင် ထည့်ပါ။" };
  const tip = input.tip ?? 0;
  if (!isInt(tip, 0, 10_000_000)) return { ok: false, error: "Tip မှန်အောင် ထည့်ပါ။" };
  const tipStaffId = tip > 0 ? input.tipStaffId ?? null : null;
  // Foreign cash: only currencies the shop set a rate for, and only as cash.
  const fxIn = input.fx ?? null;
  const fxSet = fxIn ? shopSettings(shop.settings).fx.find((x) => x.code === fxIn.code && !x.off) : null;
  if (fxIn) {
    if (!fxSet) return { ok: false, error: "ဒီငွေကြေးကို လက်မခံထားပါ — ဆက်တင်မှာ ပေါက်ဈေး ထည့်ပါ။" };
    if (input.method !== "cash") return { ok: false, error: "နိုင်ငံခြားငွေကို ငွေသားနဲ့ပဲ ယူလို့ရပါတယ်။" };
    if (!isInt(fxIn.amount, 1, 1_000_000_000)) return { ok: false, error: "ယူငွေ မှန်အောင် ထည့်ပါ။" };
  }
  const rawExtras = (input.extras ?? []).filter((x) => x && x.amount);
  if (rawExtras.length > 6) return { ok: false, error: "အပိုကုန်ကျစရိတ် ၆ ခုထက် မထည့်နိုင်ပါ။" };
  if (rawExtras.some((x) => !isInt(x.amount, 1, 10_000_000) || typeof x.label !== "string"))
    return { ok: false, error: "အပိုကုန်ကျစရိတ် ပမာဏ မှန်အောင် ထည့်ပါ။" };
  const extras = rawExtras.map((x) => ({
    label: x.label.trim().slice(0, 40) || "အပိုကုန်ကျစရိတ်",
    amount: x.amount,
    ...(x.delivery === true ? { delivery: true } : {}),
  }));
  const extrasTotal = extras.reduce((t, x) => t + x.amount, 0);
  const note = (input.note ?? "").trim().slice(0, 300) || null;

  try {
    const result = await db.transaction(async (tx) => {
      // One checkout at a time per shop: serialises receipt numbers and stock.
      await tx.select({ id: shopTable.id }).from(shopTable).where(eq(shopTable.id, shop.id)).for("update");

      if (mobile) {
        const [prior] = await tx.select({ id: sale.id }).from(sale).where(eq(sale.id, mobile.id));
        if (prior) throw new SaleError("ဒီဘေလ်ကို ရောင်းပြီးပါပြီ။ အရောင်းမှတ်တမ်းကို စစ်ပါ။");
      }
      const itemIds = [...new Set(lines.map((l) => l.itemId))];
      const items = await tx
        .select()
        .from(catalogItem)
        .where(and(eq(catalogItem.shopId, shop.id), inArray(catalogItem.id, itemIds)))
        .for("update");
      const variants = await tx.select().from(itemVariant).where(inArray(itemVariant.itemId, itemIds)).for("update");
      const units = await tx.select().from(itemUnit).where(inArray(itemUnit.itemId, itemIds));
      const staffIds = [...new Set([...lines.map((l) => l.staffId), tipStaffId].filter((x): x is string => !!x))];
      const people = staffIds.length
        ? await tx
            .select({ id: staff.id, name: staff.name })
            .from(staff)
            .where(and(eq(staff.shopId, shop.id), eq(staff.status, "active"), inArray(staff.id, staffIds)))
        : [];

      let ticketRow: { id: string } | null = null;
      if (input.ticketId) {
        const [t] = await tx
          .select({ id: ticket.id, status: ticket.status })
          .from(ticket)
          .where(and(eq(ticket.id, input.ticketId), eq(ticket.shopId, shop.id)))
          .for("update");
        if (!t) throw new SaleError("Ticket ကို ရှာမတွေ့ပါ။");
        if (t.status === "paid" || t.status === "cancelled") throw new SaleError("ဒီ ticket က ငွေရှင်းပြီး / ပယ်ဖျက်ပြီးသားပါ။");
        ticketRow = t;
      }
      if (input.pendingId) {
        const [b] = await tx
          .select({ status: pendingBill.status })
          .from(pendingBill)
          .where(and(eq(pendingBill.id, input.pendingId), eq(pendingBill.shopId, shop.id)))
          .for("update");
        if (!b) throw new SaleError("Pending ဘေလ်ကို ရှာမတွေ့ပါ။");
        if (b.status !== "open") throw new SaleError("ဒီ pending ဘေလ်က ငွေရှင်းပြီး / ဖျက်ပြီးသားပါ။");
      }

      const rows: {
        item: (typeof items)[number];
        variant: (typeof variants)[number] | null;
        unitName: string;
        factor: number;
        price: number;
        cost: number;
        qty: number;
        name: string;
        staff: { id: string; name: string } | null;
        commission: number;
      }[] = [];
      for (const l of lines) {
        const item = items.find((i) => i.id === l.itemId);
        if (!item) throw new SaleError("ပစ္စည်းတစ်ခု ဖျက်ထားပြီးပါပြီ — ခြင်းကို ပြန်စစ်ပါ။");
        const variant = l.variantId ? variants.find((v) => v.id === l.variantId && v.itemId === item.id) ?? null : null;
        if (mobile && (item.kind !== "product" || (l.variantId && !variant))) throw new SaleError("ပစ္စည်းစာရင်းကို ပြန်ဖွင့်ပါ။");
        if (item.options.length && !variant) throw new SaleError(`"${item.name}" ရဲ့ variant ကို ရွေးပါ။`);
        const unit = l.unitId ? units.find((u) => u.id === l.unitId && u.itemId === item.id) : null;
        if (l.unitId && !unit) throw new SaleError(`"${item.name}" ရဲ့ ယူနစ် ပြောင်းသွားပါပြီ — ပြန်ထည့်ပါ။`);
        const factor = unit?.factor ?? 1;
        const base = variant?.price ?? item.price;
        const price = unit ? unit.price : base;
        const who = l.staffId ? people.find((p) => p.id === l.staffId) : null;
        if (l.staffId && !who) throw new SaleError("ဝန်ထမ်းတစ်ယောက် ပိတ်ထား / ဖျက်ထားပါပြီ — ပြန်ရွေးပါ။");
        rows.push({
          staff: who ?? null,
          // Commission is on the line price before any order discount.
          commission: who && item.commissionPct ? Math.round((price * l.qty * item.commissionPct) / 100) : 0,
          item,
          variant,
          unitName: unit?.name ?? item.unit,
          factor,
          price,
          cost: item.cost * factor,
          qty: l.qty,
          name: variant ? `${item.name} · ${variant.values.join(" / ")}` : item.name,
        });
      }

      // Stock check in base units, per variant / item.
      const need = new Map<string, number>();
      for (const r of rows) {
        if (r.item.kind !== "product") continue;
        const k = r.variant ? `v:${r.variant.id}` : `i:${r.item.id}`;
        need.set(k, (need.get(k) ?? 0) + r.qty * r.factor);
      }
      for (const [k, n] of need) {
        const [kind, id] = k.split(":");
        const have = kind === "v" ? variants.find((v) => v.id === id)?.stock ?? 0 : items.find((i) => i.id === id)?.stock ?? 0;
        if (have < n) {
          const name = kind === "v" ? rows.find((r) => r.variant?.id === id)!.name : rows.find((r) => r.item.id === id)!.name;
          throw new SaleError(`"${name}" stock မလောက်ပါ — ${have} ပဲ ကျန်ပါတယ်။`);
        }
      }

      const tipTo = tipStaffId ? people.find((p) => p.id === tipStaffId) : null;
      if (tipStaffId && !tipTo) throw new SaleError("Tip ပေးမယ့် ဝန်ထမ်းကို ရှာမတွေ့ပါ။");

      const subtotal = rows.reduce((t, r) => t + r.price * r.qty, 0);
      if (input.discount > subtotal) throw new SaleError("လျှော့ဈေးက စုစုပေါင်းထက် များနေပါတယ်။");
      const total = subtotal - input.discount + extrasTotal;
      if (mobile && (total !== mobile.expected || mobile.currency !== shopMoney(shop).code)) {
        throw new SaleError("ဈေးနှုန်း ပြောင်းထားပါတယ်။ ပစ္စည်းစာရင်းကို ပြန်ဖွင့်ပါ။");
      }
      // Foreign cash counts first at the saved rate; shop-currency cash tops it up.
      const fxWorth = fxIn && fxSet ? fxValue(fxIn.amount, shopMoney(shop), money(fxSet.code), fxSet.rate) : 0;
      const fxApplied = Math.min(fxWorth, total);
      const basePaid = Math.min(input.paid, total - fxApplied);
      const paid = fxApplied + basePaid;
      const due = total - paid;
      const fx: SaleFx | null =
        fxIn && fxSet
          ? { code: fxSet.code, amount: fxIn.amount, rate: fxSet.rate, value: fxWorth, change: Math.max(0, fxWorth - total - tip) }
          : null;

      let customerId: string | null = null;
      let customerName: string | null = null;
      if (input.customerId) {
        const [c] = await tx
          .select({ id: customer.id, name: customer.name })
          .from(customer)
          .where(and(eq(customer.id, input.customerId), eq(customer.shopId, shop.id)));
        if (!c) throw new SaleError("ဖောက်သည်ကို ရှာမတွေ့ပါ။");
        customerId = c.id;
        customerName = c.name;
      } else if (input.newCustomer?.name.trim()) {
        const name = input.newCustomer.name.trim().slice(0, 80);
        const phone = input.newCustomer.phone.replace(/[^\d+]/g, "").slice(0, 20) || null;
        const [c] = await tx.insert(customer).values({ shopId: shop.id, name, phone }).returning({ id: customer.id });
        customerId = c.id;
        customerName = name;
      }
      if (due > 0 && !has(actor, "sellOnCredit")) throw new SaleError("အကြွေး ရောင်းခွင့် မရှိပါ။ ငွေ အပြည့် ယူပါ။");
      if (due > 0 && !customerId) throw new SaleError("အကြွေးရောင်းရင် ဖောက်သည် ရွေးပါ။");

      const [{ next }] = await tx
        .select({ next: sql<number>`coalesce(max(${sale.receiptNo}), 0)::int + 1` })
        .from(sale)
        .where(eq(sale.shopId, shop.id));
      const now = new Date();
      const [s] = await tx
        .insert(sale)
        .values({
          shopId: shop.id,
          ...(mobile && { id: mobile.id }),
          receiptNo: next,
          customerId,
          // Who rang it up: the staff member signed in with a PIN (owner → none).
          staffId: actor.kind === "staff" ? actor.id : null,
          total,
          discount: input.discount,
          cost: rows.reduce((t, r) => t + r.cost * r.qty, 0),
          due,
          dueAt: due ? new Date(now.getTime() + shopSettings(shop.settings).creditDays * 86_400_000) : null,
          itemCount: rows.reduce((t, r) => t + r.qty, 0),
          tip,
          tipStaffId,
          extras,
          note,
          createdAt: now,
        })
        .returning({ id: sale.id });

      await tx.insert(saleItem).values(
        rows.map((r) => ({
          saleId: s.id,
          shopId: shop.id,
          itemId: r.item.id,
          variantId: r.variant?.id ?? null,
          name: r.name,
          qty: r.qty,
          price: r.price,
          cost: r.cost,
          unitName: r.unitName,
          unitFactor: r.factor,
          staffId: r.staff?.id ?? null,
          commission: r.commission,
        }))
      );
      if (fx && fxApplied > 0)
        await tx.insert(payment).values({
          shopId: shop.id,
          saleId: s.id,
          customerId,
          method: "cash",
          amount: fxApplied,
          fxCurrency: fx.code,
          fxAmount: fx.amount,
          fxRate: fx.rate,
          fxChange: fx.change,
          createdAt: now,
        });
      if (basePaid > 0)
        await tx
          .insert(payment)
          .values({ shopId: shop.id, saleId: s.id, customerId, method: input.method, amount: basePaid, createdAt: now });

      if (ticketRow) {
        await tx.update(ticket).set({ status: "paid", saleId: s.id, customerId, finishedAt: now }).where(eq(ticket.id, ticketRow.id));
        await tx
          .update(appointment)
          .set({ status: "done" })
          .where(and(eq(appointment.shopId, shop.id), eq(appointment.ticketId, ticketRow.id)));
      }

      if (input.pendingId) {
        await tx
          .update(pendingBill)
          .set({ status: "paid", saleId: s.id, customerId, updatedAt: now })
          .where(eq(pendingBill.id, input.pendingId));
      }

      // Take the stock off (base units). Items with variants keep their sum in step.
      const moves: (typeof stockMove.$inferInsert)[] = [];
      for (const [k, n] of need) {
        const [kind, id] = k.split(":");
        if (kind === "v") {
          const [v] = await tx
            .update(itemVariant)
            .set({ stock: sql`${itemVariant.stock} - ${n}` })
            .where(eq(itemVariant.id, id))
            .returning({ stock: itemVariant.stock });
          const itemId = variants.find((x) => x.id === id)!.itemId;
          await tx
            .update(catalogItem)
            .set({ stock: sql`coalesce(${catalogItem.stock}, 0) - ${n}` })
            .where(eq(catalogItem.id, itemId));
          moves.push({ shopId: shop.id, itemId, variantId: id, change: -n, after: v.stock, reason: "sale", saleId: s.id, createdAt: now });
        } else {
          const [it] = await tx
            .update(catalogItem)
            .set({ stock: sql`${catalogItem.stock} - ${n}` })
            .where(eq(catalogItem.id, id))
            .returning({ stock: catalogItem.stock });
          moves.push({ shopId: shop.id, itemId: id, change: -n, after: it.stock ?? 0, reason: "sale", saleId: s.id, createdAt: now });
        }
      }
      if (moves.length) await tx.insert(stockMove).values(moves);

      return {
        ok: true as const,
        saleId: s.id,
        receiptNo: next,
        at: now.toISOString(),
        lines: rows.map((r) => ({ name: r.name, qty: r.qty, unit: r.unitName, price: r.price, staff: r.staff?.name ?? null })),
        subtotal,
        discount: input.discount,
        total,
        paid,
        due,
        method: input.method,
        customer: customerName,
        tip,
        tipStaff: tipTo?.name ?? null,
        extras,
        note,
        fx,
      };
    });
    return result;
  } catch (e) {
    if (e instanceof SaleError) return { ok: false, error: e.message };
    throw e;
  }
}
