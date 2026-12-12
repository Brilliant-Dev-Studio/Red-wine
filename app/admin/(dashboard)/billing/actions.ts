"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";
import { audit } from "@/lib/audit";
import { addMonths, lastPayment } from "@/lib/billing";
import { db } from "@/lib/db";
import { billingPayment, invoice, PAYMENT_METHODS, platformSetting, shop, user, type PaymentMethod } from "@/lib/db/schema";
import { getPackagePrices, PACKAGE_PRICE_KEY, PACKAGE_PRICE_TAG } from "@/lib/package-price";
import { isPeriod, PACKAGE_PLAN, PERIODS, perMonth, type PackagePrices } from "@/lib/pricing";
import { INVOICE_DUE_DAYS } from "@/lib/invoice-format";
import { newInvoiceToken, openInvoice } from "@/lib/invoices";
import { requireAdmin } from "@/lib/session";

export type BillingResult = { ok: true; paidUntil: string; invoiceId: string } | { ok: false; error: string; field?: "months" | "amount" | "method" | "reference" };

const refresh = (shopId: string) => {
  revalidatePath("/admin/billing");
  revalidatePath(`/admin/shops/${shopId}`);
  revalidatePath("/admin/shops");
};

/**
 * Record money a shop paid for its package. Extends paid-until by `months` from
 * the later of now and the current paid-until, and opens a demo or suspended
 * shop (unbanning the owner's login).
 */
export async function recordPayment(
  shopId: string,
  input: { months: number; amount: number; method: string; reference?: string; note?: string },
): Promise<BillingResult> {
  const { user: admin } = await requireAdmin({ allow: "billing" });
  const months = Number(input.months);
  const amount = Math.round(Number(input.amount));
  const method = String(input.method) as PaymentMethod;
  const reference = String(input.reference ?? "").trim().slice(0, 80) || null;
  const note = String(input.note ?? "").trim().slice(0, 300) || null;
  if (!isPeriod(months)) return { ok: false, error: "လ ရွေးပါ။", field: "months" };
  if (!Number.isFinite(amount) || amount <= 0 || amount > 100_000_000) return { ok: false, error: "ရတဲ့ငွေ ထည့်ပါ။", field: "amount" };
  if (!PAYMENT_METHODS.includes(method)) return { ok: false, error: "ဘယ်လို ပေးလဲ ရွေးပါ။", field: "method" };

  const [s] = await db.select().from(shop).where(eq(shop.id, shopId));
  if (!s) return { ok: false, error: "ဆိုင် မတွေ့ပါ။" };

  const now = new Date();
  const from = s.paidUntil && s.paidUntil > now ? s.paidUntil : now;
  const to = addMonths(from, months);
  const reopen = s.status !== "active";
  const [owner] = await db.select({ name: user.name, email: user.email }).from(user).where(eq(user.id, s.ownerId));
  const open = await openInvoice(shopId);
  const price = perMonth((await getPackagePrices())[months], months);

  const invoiceId = await db.transaction(async (tx) => {
    const [pay] = await tx.insert(billingPayment).values({
      shopId,
      shopName: s.name,
      plan: PACKAGE_PLAN,
      months,
      amount,
      method,
      reference,
      note,
      periodFrom: from,
      periodTo: to,
      prevPaidUntil: s.paidUntil,
      recordedBy: admin.id,
      recordedByName: admin.name,
    }).returning({ id: billingPayment.id });
    // Settle the shop's open invoice, or make a paid one to send as the receipt.
    const paid = { status: "paid" as const, paidAt: now, paymentId: pay.id, method, months, amount, periodFrom: from, periodTo: to };
    let invId: string;
    if (open) {
      await tx.update(invoice).set(paid).where(eq(invoice.id, open.id));
      invId = open.id;
    } else {
      const [inv] = await tx
        .insert(invoice)
        .values({
          ...paid,
          token: newInvoiceToken(),
          shopId,
          shopName: s.name,
          ownerName: owner?.name ?? "",
          ownerEmail: owner?.email ?? "",
          phone: s.phone,
          plan: PACKAGE_PLAN,
          unitPrice: price,
          origin: "payment",
          dueAt: now,
          createdBy: admin.id,
          createdByName: admin.name,
        })
        .returning({ id: invoice.id });
      invId = inv.id;
    }
    await tx
      .update(shop)
      .set({ paidUntil: to, ...(reopen ? { status: "active" as const, trialEndsAt: null } : {}) })
      .where(eq(shop.id, shopId));
    return invId;
  });
  // Direct update: billing staff have no admin-plugin rights to call unbanUser.
  if (s.status === "suspended") await db.update(user).set({ banned: false, banReason: null, banExpires: null }).where(eq(user.id, s.ownerId));

  await audit(shopId, admin, "billing.paid", { months, amount, method, until: to.toISOString(), ...(reopen ? { opened: s.status } : {}) });
  if (reopen) await audit(shopId, admin, "shop.activated", { by: "payment" });
  refresh(shopId);
  return { ok: true, paidUntil: to.toISOString(), invoiceId };
}

/** Undo the shop's latest payment (a typo). Paid-until goes back; the shop's status is left as it is. */
export async function undoLastPayment(shopId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const { user: admin } = await requireAdmin({ allow: "billing" });
  const p = await lastPayment(shopId);
  if (!p) return { ok: false, error: "ဖျက်စရာ မှတ်တမ်း မရှိပါ။" };
  await db.transaction(async (tx) => {
    // Its invoice goes back to unpaid if it was sent first, else it is voided.
    const [inv] = await tx.select({ id: invoice.id, origin: invoice.origin }).from(invoice).where(eq(invoice.paymentId, p.id));
    if (inv) {
      await tx
        .update(invoice)
        .set(inv.origin === "issued" ? { status: "unpaid", paidAt: null, paymentId: null, method: null } : { status: "void", paymentId: null })
        .where(eq(invoice.id, inv.id));
    }
    await tx.delete(billingPayment).where(eq(billingPayment.id, p.id));
    await tx.update(shop).set({ paidUntil: p.prevPaidUntil }).where(eq(shop.id, shopId));
  });
  await audit(shopId, admin, "billing.voided", { months: p.months, amount: p.amount, method: p.method });
  refresh(shopId);
  return { ok: true };
}

export type PricesResult = { ok: true } | { ok: false; error: string; field?: number };

/**
 * Set the package price for each period (3 / 6 / 12 months). Used for new
 * payment prefill, invoices, MRR and the landing page; payments already
 * recorded keep the amount they had.
 */
export async function savePackagePrices(input: Record<number, number>): Promise<PricesResult> {
  const { user: me } = await requireAdmin();
  const next = {} as PackagePrices;
  for (const p of PERIODS) {
    const n = Number(input[p]);
    if (!Number.isInteger(n) || n < 1000 || n > 100_000_000) return { ok: false, error: "၁,၀၀၀ နဲ့ ၁၀၀,၀၀၀,၀၀၀ ကြား ကျပ် ပမာဏ ထည့်ပါ။", field: p };
    next[p] = n;
  }
  const prev = await getPackagePrices();
  const changed = PERIODS.filter((p) => prev[p] !== next[p]);
  if (changed.length === 0) return { ok: true };
  const value = { prices: next };
  await db
    .insert(platformSetting)
    .values({ key: PACKAGE_PRICE_KEY, value, updatedBy: me.id })
    .onConflictDoUpdate({ target: platformSetting.key, set: { value, updatedBy: me.id, updatedAt: new Date() } });
  await audit(null, me, "pricing.updated", { changes: changed.map((p) => `${p}m ${prev[p]}→${next[p]}`).join(", ") });
  updateTag(PACKAGE_PRICE_TAG);
  revalidatePath("/admin/billing");
  revalidatePath("/");
  return { ok: true };
}

/* ---------- invoices ---------- */

export type IssueResult = { ok: true; id: string } | { ok: false; error: string; field?: "months" | "amount" | "due" | "note" };

/**
 * Bill a shop for `months` of its package (e.g. right after opening the account).
 * Any older unpaid invoice of the shop is voided so only one is open.
 */
export async function issueInvoice(shopId: string, input: { months: number; amount?: number; dueDays: number; note?: string }): Promise<IssueResult> {
  const { user: me } = await requireAdmin({ allow: "billing" });
  const months = Number(input.months);
  const dueDays = Number(input.dueDays);
  const note = String(input.note ?? "").trim().slice(0, 300) || null;
  if (!isPeriod(months)) return { ok: false, error: "လ ရွေးပါ။", field: "months" };
  if (!(INVOICE_DUE_DAYS as readonly number[]).includes(dueDays)) return { ok: false, error: "ပေးရမယ့်ရက် ရွေးပါ။", field: "due" };

  const [s] = await db.select().from(shop).where(eq(shop.id, shopId));
  if (!s) return { ok: false, error: "ဆိုင် မတွေ့ပါ။" };
  const [owner] = await db.select({ name: user.name, email: user.email }).from(user).where(eq(user.id, s.ownerId));
  const total = (await getPackagePrices())[months];
  const price = perMonth(total, months);
  const amount = input.amount === undefined || input.amount === null ? total : Math.round(Number(input.amount));
  if (!Number.isFinite(amount) || amount <= 0 || amount > 100_000_000) return { ok: false, error: "ပမာဏ ထည့်ပါ။", field: "amount" };

  const now = new Date();
  const from = s.paidUntil && s.paidUntil > now ? s.paidUntil : now;
  const id = await db.transaction(async (tx) => {
    await tx.update(invoice).set({ status: "void" }).where(and(eq(invoice.shopId, shopId), eq(invoice.status, "unpaid")));
    const [inv] = await tx
      .insert(invoice)
      .values({
        token: newInvoiceToken(),
        shopId,
        shopName: s.name,
        ownerName: owner?.name ?? "",
        ownerEmail: owner?.email ?? "",
        phone: s.phone,
        plan: PACKAGE_PLAN,
        months,
        unitPrice: price,
        amount,
        periodFrom: from,
        periodTo: addMonths(from, months),
        dueAt: new Date(now.getTime() + dueDays * 86_400_000),
        note,
        createdBy: me.id,
        createdByName: me.name,
      })
      .returning({ id: invoice.id, number: invoice.number });
    return inv;
  });
  await audit(shopId, me, "invoice.issued", { number: id.number, months, amount });
  revalidatePath("/admin/billing");
  return { ok: true, id: id.id };
}

/** Cancel an unpaid invoice (wrong amount, shop changed its mind). */
export async function voidInvoice(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const { user: me } = await requireAdmin({ allow: "billing" });
  const [row] = await db
    .update(invoice)
    .set({ status: "void" })
    .where(and(eq(invoice.id, id), eq(invoice.status, "unpaid")))
    .returning({ shopId: invoice.shopId, number: invoice.number, amount: invoice.amount });
  if (!row) return { ok: false, error: "ငွေရပြီးသား ဒါမှမဟုတ် ပယ်ပြီးသား invoice ပါ။" };
  await audit(row.shopId, me, "invoice.voided", { number: row.number, amount: row.amount });
  revalidatePath("/admin/billing");
  revalidatePath(`/admin/invoices/${id}`);
  return { ok: true };
}
