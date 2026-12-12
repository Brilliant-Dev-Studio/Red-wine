"use server";

import { and, asc, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { BUSINESS_TYPES, shop, shopNote, staff, user, type BusinessType } from "@/lib/db/schema";
import { hashPin, newPin } from "@/lib/pin";
import { requireAdmin } from "@/lib/session";
import { setShopCookie } from "@/lib/shop-cookie";
import { tempPassword } from "@/lib/temp-password";

export type Result = { ok: true } | { ok: false; error: string };
export type SecretResult = { ok: true; secret: string } | { ok: false; error: string };

const DAY = 86_400_000;
const page = (id: string) => `/admin/shops/${id}`;

async function loadShop(id: string) {
  const [row] = await db.select().from(shop).where(eq(shop.id, id));
  return row ?? null;
}

/* ---------- shop ---------- */

export type EditShopState = { ok: boolean; error?: string; field?: string } | null;

export async function updateShop(id: string, _prev: EditShopState, form: FormData): Promise<EditShopState> {
  const { user: admin } = await requireAdmin();
  const s = await loadShop(id);
  if (!s) return { ok: false, error: "ဆိုင် မတွေ့ပါ။" };

  const name = String(form.get("name") ?? "").trim();
  const phone = String(form.get("phone") ?? "").trim() || null;
  const address = String(form.get("address") ?? "").trim() || null;
  const businessType = String(form.get("businessType") ?? "") as BusinessType;
  if (name.length < 2) return { ok: false, error: "ဆိုင်နာမည် ထည့်ပါ။", field: "name" };
  if (phone && !/^[0-9+\-\s()]{6,20}$/.test(phone)) return { ok: false, error: "ဖုန်းနံပါတ် မှန်မှန် ထည့်ပါ။", field: "phone" };
  if (address && address.length > 300) return { ok: false, error: "လိပ်စာ ရှည်လွန်းပါတယ်။", field: "address" };
  if (!BUSINESS_TYPES.includes(businessType)) return { ok: false, error: "လုပ်ငန်းအမျိုးအစား ရွေးပါ။", field: "businessType" };

  const changed = (["name", "phone", "address", "businessType"] as const).filter((k) => (s[k] ?? null) !== ({ name, phone, address, businessType })[k]);
  if (changed.length === 0) return { ok: true };
  await db.update(shop).set({ name, phone, address, businessType }).where(eq(shop.id, id));
  await audit(id, admin, "shop.updated", { fields: changed.join(", ") });
  revalidatePath(page(id));
  return { ok: true };
}

/** Add days to a demo. An expired demo restarts from today. */
export async function extendDemo(id: string, days: number): Promise<Result> {
  const { user: admin } = await requireAdmin();
  if (![1, 3, 5, 7].includes(days)) return { ok: false, error: "ရက် မှားနေပါတယ်။" };
  const s = await loadShop(id);
  if (!s) return { ok: false, error: "ဆိုင် မတွေ့ပါ။" };
  if (s.status !== "demo") return { ok: false, error: "Demo ဆိုင်မှသာ ရက်တိုးလို့ရပါတယ်။" };
  const base = Math.max(Date.now(), s.trialEndsAt?.getTime() ?? 0);
  const until = new Date(base + days * DAY);
  await db.update(shop).set({ trialEndsAt: until }).where(eq(shop.id, id));
  await audit(id, admin, "shop.demo_extended", { days, until: until.toISOString() });
  revalidatePath(page(id));
  return { ok: true };
}

/**
 * Deletes the shop and all its data. The owner's login goes too unless they
 * still have another shop (a branch or the main one). The admin must type the shop's name.
 */
export async function deleteShop(id: string, confirmName: string): Promise<Result> {
  const { user: admin } = await requireAdmin();
  const s = await loadShop(id);
  if (!s) return { ok: false, error: "ဆိုင် မတွေ့ပါ။" };
  if (confirmName.trim() !== s.name) return { ok: false, error: "ဆိုင်နာမည် မကိုက်ပါ။" };

  // Logged first so the entry survives (its shop_id becomes null).
  await audit(id, admin, "shop.deleted", { shopId: id, name: s.name, ownerId: s.ownerId });
  await db.delete(shop).where(eq(shop.id, id));
  const [left] = await db.select({ id: shop.id }).from(shop).where(eq(shop.ownerId, s.ownerId)).orderBy(asc(shop.createdAt)).limit(1);
  if (left) {
    // Deleting a main shop: its oldest branch becomes the new main, the rest point at it.
    if (!s.parentId) {
      await db.update(shop).set({ parentId: null }).where(eq(shop.id, left.id));
      await db.update(shop).set({ parentId: left.id }).where(and(eq(shop.ownerId, s.ownerId), ne(shop.id, left.id)));
    }
  } else {
    await auth.api.removeUser({ headers: await headers(), body: { userId: s.ownerId } }).catch(() => {});
  }
  revalidatePath("/admin/shops");
  redirect("/admin/shops");
}

/* ---------- owner login ---------- */

/** New temporary password, shown once. Signs the owner out everywhere and makes them pick a new one. */
export async function resetOwnerPassword(id: string): Promise<SecretResult> {
  const { user: admin } = await requireAdmin();
  const s = await loadShop(id);
  if (!s) return { ok: false, error: "ဆိုင် မတွေ့ပါ။" };
  const password = tempPassword();
  const h = await headers();
  try {
    await auth.api.setUserPassword({ headers: h, body: { userId: s.ownerId, newPassword: password } });
    await auth.api.revokeUserSessions({ headers: h, body: { userId: s.ownerId } });
  } catch {
    return { ok: false, error: "Password reset လုပ်လို့ မရပါ။ ပြန်ကြိုးစားပါ။" };
  }
  await db.update(user).set({ mustChangePassword: true }).where(eq(user.id, s.ownerId));
  await audit(id, admin, "owner.password_reset");
  revalidatePath(page(id));
  return { ok: true, secret: password };
}

export async function revokeOwnerSessions(id: string): Promise<Result> {
  const { user: admin } = await requireAdmin();
  const s = await loadShop(id);
  if (!s) return { ok: false, error: "ဆိုင် မတွေ့ပါ။" };
  await auth.api.revokeUserSessions({ headers: await headers(), body: { userId: s.ownerId } });
  await audit(id, admin, "owner.sessions_revoked");
  revalidatePath(page(id));
  return { ok: true };
}

/* ---------- view as owner ---------- */

/** Sign this browser in as the shop's owner for support (one hour, audited). */
export async function viewAsOwner(id: string): Promise<Result> {
  const { user: admin } = await requireAdmin();
  const s = await loadShop(id);
  if (!s) return { ok: false, error: "ဆိုင် မတွေ့ပါ။" };
  // A suspended shop's owner is banned, so no session can be made for them.
  if (s.status === "suspended") return { ok: false, error: "ပိတ်ထားတဲ့ ဆိုင်ပါ။ ဝင်ကြည့်ဖို့ ဆိုင်ကို အရင် ပြန်ဖွင့်ပါ။" };
  try {
    await auth.api.impersonateUser({ headers: await headers(), body: { userId: s.ownerId } });
  } catch {
    return { ok: false, error: "ဝင်ကြည့်လို့ မရပါ။ ခဏနေ ပြန်စမ်းပါ။" };
  }
  // Open this shop, not whichever of the owner's shops was last used here.
  await setShopCookie(s.id);
  await audit(id, admin, "shop.impersonated");
  redirect("/app");
}

/* ---------- staff ---------- */

async function loadStaff(shopId: string, staffId: string) {
  const [row] = await db.select().from(staff).where(and(eq(staff.id, staffId), eq(staff.shopId, shopId)));
  return row ?? null;
}

export async function setStaffStatus(shopId: string, staffId: string, next: "active" | "disabled"): Promise<Result> {
  const { user: admin } = await requireAdmin();
  const m = await loadStaff(shopId, staffId);
  if (!m) return { ok: false, error: "Staff မတွေ့ပါ။" };
  await db.update(staff).set({ status: next }).where(eq(staff.id, staffId));
  await audit(shopId, admin, next === "disabled" ? "staff.disabled" : "staff.enabled", { staff: m.name });
  revalidatePath(page(shopId));
  return { ok: true };
}

/** New 6-digit PIN, shown once. */
export async function resetStaffPin(shopId: string, staffId: string): Promise<SecretResult> {
  const { user: admin } = await requireAdmin();
  const m = await loadStaff(shopId, staffId);
  if (!m) return { ok: false, error: "Staff မတွေ့ပါ။" };
  const pin = newPin();
  await db.update(staff).set({ pinHash: await hashPin(pin) }).where(eq(staff.id, staffId));
  await audit(shopId, admin, "staff.pin_reset", { staff: m.name });
  revalidatePath(page(shopId));
  return { ok: true, secret: pin };
}

/* ---------- notes ---------- */

export type NoteState = { ok: boolean; error?: string; at?: number } | null;

export async function addNote(shopId: string, _prev: NoteState, form: FormData): Promise<NoteState> {
  const { user: admin } = await requireAdmin();
  const body = String(form.get("body") ?? "").trim();
  if (!body) return { ok: false, error: "မှတ်စု ရေးပါ။" };
  if (body.length > 2000) return { ok: false, error: "စာလုံး ၂၀၀၀ ထက် မကျော်ပါနဲ့။" };
  if (!(await loadShop(shopId))) return { ok: false, error: "ဆိုင် မတွေ့ပါ။" };
  await db.insert(shopNote).values({ shopId, authorId: admin.id, authorName: admin.name, body });
  revalidatePath(page(shopId));
  return { ok: true, at: Date.now() };
}
