"use server";

import { and, eq, ne, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { customer, sale } from "@/lib/db/schema";
import { requireShop } from "@/lib/session";

export type CustomerInput = { id?: string; name: string; phone: string; address: string; note: string };
export type CustomerResult = { ok: true; id: string } | { ok: false; error: string; field?: "name" | "phone" };

const digits = (s: string) => s.replace(/[၀-၉]/g, (d) => String(d.charCodeAt(0) - 0x1040)).replace(/[^\d+]/g, "");

export async function saveCustomer(input: CustomerInput): Promise<CustomerResult> {
  const { shop } = await requireShop({ perm: "customers" });
  const name = input.name.trim().slice(0, 80);
  if (!name) return { ok: false, error: "နာမည် ထည့်ပါ။", field: "name" };
  const phone = digits(input.phone).slice(0, 20) || null;
  if (phone && phone.replace("+", "").length < 6) return { ok: false, error: "ဖုန်းနံပါတ် မှန်အောင် ထည့်ပါ။", field: "phone" };
  const address = input.address.trim().slice(0, 300) || null;
  const note = input.note.trim().slice(0, 300) || null;

  if (phone) {
    const [dup] = await db
      .select({ name: customer.name })
      .from(customer)
      .where(and(eq(customer.shopId, shop.id), eq(customer.phone, phone), input.id ? ne(customer.id, input.id) : undefined))
      .limit(1);
    if (dup) return { ok: false, error: `ဒီဖုန်းနံပါတ်နဲ့ "${dup.name}" ရှိပြီးသားပါ။`, field: "phone" };
  }

  let id = input.id;
  if (id) {
    const [row] = await db
      .update(customer)
      .set({ name, phone, address, note })
      .where(and(eq(customer.id, id), eq(customer.shopId, shop.id)))
      .returning({ id: customer.id });
    if (!row) return { ok: false, error: "ဖောက်သည် မတွေ့ပါ။" };
  } else {
    const [row] = await db.insert(customer).values({ shopId: shop.id, name, phone, address, note }).returning({ id: customer.id });
    id = row.id;
  }
  refresh();
  return { ok: true, id };
}

/** Delete a customer. Their past orders stay (as walk-in). Not while they still owe money. */
export async function deleteCustomer(id: string, redirectTo?: string): Promise<{ ok: false; error: string } | void> {
  const { shop } = await requireShop({ perm: "customers" });
  const [{ due }] = await db
    .select({ due: sql<number>`coalesce(sum(${sale.due}), 0)::int` })
    .from(sale)
    .where(and(eq(sale.shopId, shop.id), eq(sale.customerId, id)));
  if (due > 0) return { ok: false, error: "အကြွေး ကျန်နေသေးလို့ ဖျက်လို့ မရပါ။" };
  await db.delete(customer).where(and(eq(customer.id, id), eq(customer.shopId, shop.id)));
  if (redirectTo) redirect(redirectTo);
  refresh();
}
