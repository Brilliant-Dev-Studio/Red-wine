"use server";

import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { shop } from "@/lib/db/schema";
import { getSession } from "@/lib/session";
import { setShopCookie } from "@/lib/shop-cookie";

/**
 * Owner picks which of their shops (main or a branch) this device works in.
 * On success it redirects to the new shop's home, so the cookie change and the
 * new page come back in one round trip (no extra refresh from the client).
 */
export async function switchShop(id: string): Promise<{ ok: false; error: string }> {
  const session = await getSession();
  if (!session) return { ok: false, error: "ပြန် ဝင်ပါ။" };
  const [row] = await db
    .select({ id: shop.id, status: shop.status })
    .from(shop)
    .where(and(eq(shop.id, id), eq(shop.ownerId, session.user.id)))
    .limit(1);
  if (!row) return { ok: false, error: "ဆိုင် မတွေ့ပါ။" };
  if (row.status === "suspended") return { ok: false, error: "ဒီဆိုင်ကို ယာယီ ပိတ်ထားပါတယ်။" };
  await setShopCookie(row.id);
  redirect("/app");
}
