"use server";

import { and, eq, ne } from "drizzle-orm";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { BUSINESS_TYPES, shop, user, type BusinessType } from "@/lib/db/schema";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/session";
import { tempPassword } from "@/lib/temp-password";
import { DEMO_DAYS } from "@/lib/shop-labels";

export type CreateShopResult =
  | { ok: true; shopId: string; shopName: string; email: string; password: string }
  | { ok: false; error: string; field?: string; values: Record<string, string> };

export async function createShop(_prev: CreateShopResult | null, form: FormData): Promise<CreateShopResult> {
  const { user: admin } = await requireAdmin({ allow: "billing" });

  const name = String(form.get("name") ?? "").trim();
  const ownerName = String(form.get("ownerName") ?? "").trim();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const phone = String(form.get("phone") ?? "").trim() || null;
  const businessType = String(form.get("businessType") ?? "") as BusinessType;
  const startAs = String(form.get("startAs") ?? "demo");
  // Echoed back on errors: React resets the form after an action returns.
  const values = { name, ownerName, email, phone: phone ?? "", businessType, startAs };
  const fail = (error: string, field?: string): CreateShopResult => ({ ok: false, error, field, values });

  if (name.length < 2) return fail("ဆိုင်နာမည် ထည့်ပါ။", "name");
  if (ownerName.length < 2) return fail("ပိုင်ရှင်နာမည် ထည့်ပါ။", "ownerName");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("Email မှန်မှန် ထည့်ပါ (ဥပမာ name@gmail.com)။", "email");
  if (!BUSINESS_TYPES.includes(businessType)) return fail("လုပ်ငန်းအမျိုးအစား ရွေးပါ။", "businessType");

  const password = tempPassword();
  let ownerId: string;
  try {
    // Called without request headers: a trusted server call, allowed because
    // requireAdmin() above already checked the caller (billing staff have no
    // admin-plugin rights of their own). The role is fixed to a shop owner.
    const res = await auth.api.createUser({
      body: { email, password, name: ownerName, role: "user" },
    });
    ownerId = res.user.id;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (/exist/i.test(msg)) return fail("ဒီ email နဲ့ အကောင့် ရှိပြီးသားပါ။", "email");
    return fail("အကောင့်ဖွင့်လို့ မရပါ။ ပြန်ကြိုးစားပါ။");
  }

  let shopId: string;
  try {
    const [created] = await db.insert(shop).values({
      name,
      businessType,
      phone,
      ownerId,
      createdBy: admin.id,
      status: startAs === "active" ? "active" : "demo",
      trialEndsAt: startAs === "active" ? null : new Date(Date.now() + DEMO_DAYS * 86_400_000),
    }).returning({ id: shop.id });
    shopId = created.id;
  } catch {
    // Don't leave a login without a shop behind.
    await db.delete(user).where(eq(user.id, ownerId)).catch(() => {});
    return fail("ဆိုင် သိမ်းလို့ မရပါ။ ပြန်ကြိုးစားပါ။");
  }

  await audit(shopId, admin, "shop.created", { status: startAs === "active" ? "active" : "demo" });
  return { ok: true, shopId, shopName: name, email, password };
}

/**
 * Suspend or re-open a shop. The owner's login is banned only when none of
 * their shops is left open — suspending one branch keeps the others working.
 */
export async function setShopStatus(shopId: string, next: "active" | "suspended") {
  const { user: admin } = await requireAdmin();
  const [row] = await db.select({ ownerId: shop.ownerId }).from(shop).where(eq(shop.id, shopId));
  if (!row) return { ok: false as const, error: "ဆိုင် မတွေ့ပါ။" };

  const h = await headers();
  if (next === "suspended") {
    const [other] = await db
      .select({ id: shop.id })
      .from(shop)
      .where(and(eq(shop.ownerId, row.ownerId), ne(shop.id, shopId), ne(shop.status, "suspended")))
      .limit(1);
    if (!other) await auth.api.banUser({ headers: h, body: { userId: row.ownerId, banReason: "Shop suspended by EasyPOS admin" } });
  } else {
    await auth.api.unbanUser({ headers: h, body: { userId: row.ownerId } });
  }
  await db
    .update(shop)
    .set({ status: next, ...(next === "active" ? { trialEndsAt: null } : {}) })
    .where(eq(shop.id, shopId));
  await audit(shopId, admin, next === "suspended" ? "shop.suspended" : "shop.activated");
  return { ok: true as const };
}
