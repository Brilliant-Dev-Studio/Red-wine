"use server";

import { and, asc, eq, gt } from "drizzle-orm";
import { refreshShop as refresh } from "@/lib/session";
import { db } from "@/lib/db";
import { shop as shops, customer, payment, PAYMENT_METHODS, sale, type PaymentMethod } from "@/lib/db/schema";
import { requireShop } from "@/lib/session";
import { shopMoney } from "@/lib/shop-settings";

export type RepayResult = { ok: true; paid: number; left: number; bills: number; repayId: string } | { ok: false; error: string };

class RepayError extends Error {}

/**
 * A customer pays back credit. The money settles the chosen bill first (when
 * one is given), then their oldest bills; each bill touched gets a payment row,
 * all sharing one repay id.
 */
export async function repay(input: { customerId: string; amount: number; method: PaymentMethod; saleId?: string }): Promise<RepayResult> {
  const { shop } = await requireShop({ perm: "credit" });
  if (!Number.isInteger(input.amount) || input.amount < 1 || input.amount > 1_000_000_000) return { ok: false, error: "ပမာဏ မှန်အောင် ထည့်ပါ။" };
  if (!(PAYMENT_METHODS as readonly string[]).includes(input.method)) return { ok: false, error: "ငွေပေးချေမှု ရွေးပါ။" };

  try {
    const res = await db.transaction(async (tx) => {
      await tx.select({id:shops.id}).from(shops).where(eq(shops.id,shop.id)).for("update");
      const [c] = await tx
        .select({ id: customer.id })
        .from(customer)
        .where(and(eq(customer.id, input.customerId), eq(customer.shopId, shop.id)));
      if (!c) throw new RepayError("ဖောက်သည် မတွေ့ပါ။");
      const open = await tx
        .select({ id: sale.id, due: sale.due })
        .from(sale)
        .where(and(eq(sale.shopId, shop.id), eq(sale.customerId, c.id), gt(sale.due, 0)))
        .orderBy(asc(sale.createdAt))
        .for("update");
      const first = open.findIndex((b) => b.id === input.saleId);
      const bills = first > 0 ? [open[first], ...open.slice(0, first), ...open.slice(first + 1)] : open;
      const owed = bills.reduce((t, b) => t + b.due, 0);
      if (!owed) throw new RepayError("အကြွေး မရှိတော့ပါ။");
      if (input.amount > owed) throw new RepayError(`အကြွေး ${shopMoney(shop).amt(owed)}ပဲ ကျန်ပါတယ်။`);

      const repayId = crypto.randomUUID();
      const now = new Date();
      let left = input.amount;
      let touched = 0;
      for (const b of bills) {
        if (!left) break;
        const take = Math.min(left, b.due);
        await tx.update(sale).set({ due: b.due - take }).where(eq(sale.id, b.id));
        await tx.insert(payment).values({ shopId: shop.id, saleId: b.id, customerId: c.id, method: input.method, amount: take, kind: "repay", repayId, createdAt: now });
        left -= take;
        touched++;
      }
      return { paid: input.amount, left: owed - input.amount, bills: touched, repayId };
    });
    refresh();
    return { ok: true, ...res };
  } catch (e) {
    if (e instanceof RepayError) return { ok: false, error: e.message };
    console.error("repay", e);
    return { ok: false, error: "မသိမ်းနိုင်ပါ။ ထပ်စမ်းကြည့်ပါ။" };
  }
}
