"use server";

import { and, eq, sql } from "drizzle-orm";
import { refreshShop as refresh } from "@/lib/session";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { customer, sale } from "@/lib/db/schema";
import { requireShop } from "@/lib/session";

import { saveCustomerForShop, type CustomerInput } from "@/lib/save-customer";
export type { CustomerInput, CustomerResult } from "@/lib/save-customer";

export async function saveCustomer(input: CustomerInput) {
  const { shop } = await requireShop({ perm: "customers" });
  const result = await saveCustomerForShop(shop, input);
  if (result.ok) refresh();
  return result;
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
