"use server";

import { and, eq, inArray, sql } from "drizzle-orm";
import { refreshShop as refresh } from "@/lib/session";
import { db } from "@/lib/db";
import { catalogItem, customer, pendingBill, shop as shopTable, staff, type SaleExtra, type TicketLine } from "@/lib/db/schema";
import { has, requireShop } from "@/lib/session";

export type PendingInput = {
  id: string | null;
  lines: TicketLine[];
  discount: number;
  extras: SaleExtra[];
  customerId: string | null;
  newCustomer?: { name: string; phone: string } | null;
  /** Label when there is no customer record. */
  name: string;
  note: string;
};

export type PendingResult = { ok: true; id: string; number: number; customerId: string | null } | { ok: false; error: string };

const isInt = (n: unknown, min: number, max: number) => typeof n === "number" && Number.isInteger(n) && n >= min && n <= max;

/** Put a bill on hold, or save changes to one that is still open. Prices are taken at checkout. */
export async function savePending(input: PendingInput): Promise<PendingResult> {
  const { shop, actor } = await requireShop();
  const lines = (input.lines ?? [])
    .filter((l) => l && typeof l.itemId === "string" && isInt(l.qty, 1, 100_000))
    .map((l) => ({ itemId: l.itemId, variantId: l.variantId ?? null, unitId: l.unitId ?? null, qty: l.qty, staffId: l.staffId ?? null }));
  if (!lines.length) return { ok: false, error: "ပစ္စည်း တစ်ခုခု ထည့်ပါ။" };
  if (lines.length > 300) return { ok: false, error: "ဘေလ်တစ်ခုမှာ ၃၀၀ ထက် မထည့်နိုင်ပါ။" };
  if (!isInt(input.discount, 0, 1_000_000_000)) return { ok: false, error: "လျှော့ဈေး မှန်အောင် ထည့်ပါ။" };
  if (input.discount > 0 && !has(actor, "discount")) return { ok: false, error: "လျှော့ဈေး ပေးခွင့် မရှိပါ။" };
  const raw = (input.extras ?? []).filter((x) => x && x.amount);
  if (raw.length > 6) return { ok: false, error: "အပိုကုန်ကျစရိတ် ၆ ခုထက် မထည့်နိုင်ပါ။" };
  if (raw.some((x) => !isInt(x.amount, 1, 10_000_000) || typeof x.label !== "string")) return { ok: false, error: "အပိုကုန်ကျစရိတ် ပမာဏ မှန်အောင် ထည့်ပါ။" };
  const extras: SaleExtra[] = raw.map((x) => ({ label: x.label.trim().slice(0, 40) || "အပိုကုန်ကျစရိတ်", amount: x.amount, ...(x.delivery === true ? { delivery: true } : {}) }));

  const itemIds = [...new Set(lines.map((l) => l.itemId))];
  const staffIds = [...new Set(lines.map((l) => l.staffId).filter((x): x is string => !!x))];
  const [items, people, cust] = await Promise.all([
    db.select({ id: catalogItem.id }).from(catalogItem).where(and(eq(catalogItem.shopId, shop.id), inArray(catalogItem.id, itemIds))),
    staffIds.length ? db.select({ id: staff.id }).from(staff).where(and(eq(staff.shopId, shop.id), inArray(staff.id, staffIds))) : [],
    input.customerId ? db.select({ id: customer.id }).from(customer).where(and(eq(customer.id, input.customerId), eq(customer.shopId, shop.id))) : [],
  ]);
  if (items.length !== itemIds.length) return { ok: false, error: "ပစ္စည်း တစ်ခု ဖျက်ထားပြီးပါပြီ — ဖယ်ပြီး ပြန်သိမ်းပါ။" };
  if (people.length !== staffIds.length) return { ok: false, error: "ဝန်ထမ်းကို ရှာမတွေ့ပါ — ပြန်ရွေးပါ။" };
  if (input.customerId && !cust.length) return { ok: false, error: "ဖောက်သည်ကို ရှာမတွေ့ပါ။" };

  const now = new Date();
  const res = await db.transaction(async (tx) => {
    let customerId = input.customerId;
    if (!customerId && input.newCustomer?.name.trim()) {
      const name = input.newCustomer.name.trim().slice(0, 80);
      const phone = input.newCustomer.phone.replace(/[^\d+]/g, "").slice(0, 20) || null;
      const [c] = await tx.insert(customer).values({ shopId: shop.id, name, phone }).returning({ id: customer.id });
      customerId = c.id;
    }
    const values = {
      lines,
      discount: input.discount,
      extras,
      customerId,
      name: customerId ? null : input.name.trim().slice(0, 60) || null,
      note: input.note.trim().slice(0, 300) || null,
      updatedAt: now,
    };
    if (input.id) {
      const [b] = await tx
        .update(pendingBill)
        .set(values)
        .where(and(eq(pendingBill.id, input.id), eq(pendingBill.shopId, shop.id), eq(pendingBill.status, "open")))
        .returning({ id: pendingBill.id, number: pendingBill.number, customerId: pendingBill.customerId });
      return b ?? null;
    }
    // The shop lock keeps two tills from taking the same number.
    await tx.select({ id: shopTable.id }).from(shopTable).where(eq(shopTable.id, shop.id)).for("update");
    const [{ next }] = await tx
      .select({ next: sql<number>`coalesce(max(${pendingBill.number}), 0)::int + 1` })
      .from(pendingBill)
      .where(eq(pendingBill.shopId, shop.id));
    const [b] = await tx
      .insert(pendingBill)
      .values({ ...values, shopId: shop.id, number: next, createdBy: actor.name, createdAt: now })
      .returning({ id: pendingBill.id, number: pendingBill.number, customerId: pendingBill.customerId });
    return b;
  });
  if (!res) return { ok: false, error: "ဒီ pending ဘေလ်က ငွေရှင်းပြီး / ဖျက်ပြီးသားပါ။" };
  refresh();
  return { ok: true, ...res };
}

/** Drop an open pending bill (nothing was sold, so no stock moves). */
export async function cancelPending(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const { shop } = await requireShop();
  const [b] = await db
    .update(pendingBill)
    .set({ status: "cancelled", updatedAt: new Date() })
    .where(and(eq(pendingBill.id, id), eq(pendingBill.shopId, shop.id), eq(pendingBill.status, "open")))
    .returning({ id: pendingBill.id });
  if (!b) return { ok: false, error: "ဒီ ဘေလ်က ပိတ်ပြီးသားပါ။" };
  refresh();
  return { ok: true };
}
