import "server-only";
import { randomBytes } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { db } from "./db";
import { invoice, type InvoiceStatus } from "./db/schema";

export const newInvoiceToken = () => randomBytes(18).toString("base64url");

export type InvoiceDoc = {
  id: string;
  number: number;
  token: string;
  shopId: string | null;
  shopName: string;
  ownerName: string;
  ownerEmail: string;
  phone: string | null;
  plan: string;
  months: number;
  unitPrice: number;
  amount: number;
  periodFrom: string;
  periodTo: string;
  status: InvoiceStatus;
  dueAt: string;
  paidAt: string | null;
  method: string | null;
  note: string | null;
  createdByName: string;
  createdAt: string;
};

const toDoc = (r: typeof invoice.$inferSelect): InvoiceDoc => ({
  id: r.id,
  number: r.number,
  token: r.token,
  shopId: r.shopId,
  shopName: r.shopName,
  ownerName: r.ownerName,
  ownerEmail: r.ownerEmail,
  phone: r.phone,
  plan: r.plan,
  months: r.months,
  unitPrice: r.unitPrice,
  amount: r.amount,
  periodFrom: r.periodFrom.toISOString(),
  periodTo: r.periodTo.toISOString(),
  status: r.status,
  dueAt: r.dueAt.toISOString(),
  paidAt: r.paidAt?.toISOString() ?? null,
  method: r.method,
  note: r.note,
  createdByName: r.createdByName,
  createdAt: r.createdAt.toISOString(),
});

export async function getInvoice(id: string) {
  const [r] = await db.select().from(invoice).where(eq(invoice.id, id));
  return r ? toDoc(r) : null;
}

/** For the public link. Tokens are 24 random characters, so they can't be guessed. */
export async function getInvoiceByToken(token: string) {
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) return null;
  const [r] = await db.select().from(invoice).where(eq(invoice.token, token));
  return r ? toDoc(r) : null;
}

export async function listInvoices(limit = 30) {
  const rows = await db.select().from(invoice).orderBy(desc(invoice.createdAt)).limit(limit);
  return rows.map(toDoc);
}

/** The shop's newest unpaid invoice, which the next payment settles. */
export async function openInvoice(shopId: string) {
  const [r] = await db
    .select()
    .from(invoice)
    .where(and(eq(invoice.shopId, shopId), eq(invoice.status, "unpaid")))
    .orderBy(desc(invoice.createdAt))
    .limit(1);
  return r ?? null;
}
