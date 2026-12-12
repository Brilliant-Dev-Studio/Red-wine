"use server";

import { and, eq, inArray, ne, or, isNull } from "drizzle-orm";
import { isPanelRole, PANEL_ROLES, type PanelRole } from "@/lib/admin-roles";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { audit } from "@/lib/audit";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { user } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/session";
import { tempPassword } from "@/lib/temp-password";

export type Result = { ok: true } | { ok: false; error: string };
export type SecretResult = { ok: true; secret: string } | { ok: false; error: string };
export type AddAdminResult = { ok: true; name: string; email: string; password: string } | { ok: false; error: string; field?: "name" | "email" | "role"; values: { name: string; email: string; role: PanelRole } };

const PAGE = "/admin/admins";
// Better Auth types roles as its built-in "user" | "admin"; "billing" is a
// custom role it stores as-is (no `roles` map is configured), hence the casts.

async function loadAdmin(id: string) {
  const [row] = await db
    .select({ id: user.id, name: user.name, email: user.email, banned: user.banned, role: user.role })
    .from(user)
    .where(and(eq(user.id, id), inArray(user.role, [...PANEL_ROLES])));
  return row ?? null;
}

/** New team member (admin or billing staff) with a temporary password (shown once); they pick their own on first sign-in. */
export async function addAdmin(_prev: AddAdminResult | null, form: FormData): Promise<AddAdminResult> {
  const { user: me } = await requireAdmin();
  const name = String(form.get("name") ?? "").trim();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const roleIn = String(form.get("role") ?? "admin");
  const role: PanelRole = isPanelRole(roleIn) ? roleIn : "admin";
  const values = { name, email, role };
  if (name.length < 2) return { ok: false, error: "နာမည် ထည့်ပါ။", field: "name", values };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "Email မှန်မှန် ထည့်ပါ (ဥပမာ name@gmail.com)။", field: "email", values };

  const password = tempPassword(12);
  let id: string;
  try {
    const res = await auth.api.createUser({ headers: await headers(), body: { email, password, name, role: role as "admin" } });
    id = res.user.id;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (/exist/i.test(msg)) return { ok: false, error: "ဒီ email နဲ့ အကောင့် ရှိပြီးသားပါ (ဆိုင်ရှင် အကောင့်လည်း ဖြစ်နိုင်တယ်)။", field: "email", values };
    return { ok: false, error: "အကောင့်ဖွင့်လို့ မရပါ။ ပြန်ကြိုးစားပါ။", values };
  }
  await db.update(user).set({ mustChangePassword: true }).where(eq(user.id, id));
  await audit(null, me, "admin.created", { admin: email, role });
  revalidatePath(PAGE);
  return { ok: true, name, email, password };
}

/** New temporary password for another admin, shown once. Signs them out everywhere. */
export async function resetAdminPassword(id: string): Promise<SecretResult> {
  const { user: me } = await requireAdmin();
  if (id === me.id) return { ok: false, error: "ကိုယ့် password ကို “Password ပြောင်းမယ်” ကနေ ပြောင်းပါ။" };
  const a = await loadAdmin(id);
  if (!a) return { ok: false, error: "Admin မတွေ့ပါ။" };
  const password = tempPassword(12);
  const h = await headers();
  try {
    await auth.api.setUserPassword({ headers: h, body: { userId: id, newPassword: password } });
    await auth.api.revokeUserSessions({ headers: h, body: { userId: id } });
  } catch {
    return { ok: false, error: "Password reset လုပ်လို့ မရပါ။ ပြန်ကြိုးစားပါ။" };
  }
  await db.update(user).set({ mustChangePassword: true }).where(eq(user.id, id));
  await audit(null, me, "admin.password_reset", { admin: a.email });
  revalidatePath(PAGE);
  return { ok: true, secret: password };
}

/** Switch someone between full admin and billing staff. Never yourself, never the last admin. */
export async function setAdminRole(id: string, role: PanelRole): Promise<Result> {
  const { user: me } = await requireAdmin();
  if (!isPanelRole(role)) return { ok: false, error: "Role မမှန်ပါ။" };
  if (id === me.id) return { ok: false, error: "ကိုယ့် role ကို ကိုယ် ပြောင်းလို့ မရပါ။" };
  const a = await loadAdmin(id);
  if (!a) return { ok: false, error: "မတွေ့ပါ။" };
  if (a.role === role) return { ok: true };
  try {
    await auth.api.setRole({ headers: await headers(), body: { userId: id, role: role as "admin" } });
    // Pages they had open keep working only as far as the new role allows.
    await auth.api.revokeUserSessions({ headers: await headers(), body: { userId: id } });
  } catch {
    return { ok: false, error: "မလုပ်နိုင်ပါ။ ပြန်ကြိုးစားပါ။" };
  }
  await audit(null, me, "admin.role_changed", { admin: a.email, from: a.role, to: role });
  revalidatePath(PAGE);
  return { ok: true };
}

/**
 * Block (sign-in refused, signed out everywhere) or unblock another admin.
 * Never yourself, and never the last admin who can still sign in.
 */
export async function setAdminBlocked(id: string, blocked: boolean): Promise<Result> {
  const { user: me } = await requireAdmin();
  if (id === me.id) return { ok: false, error: "ကိုယ့်ကိုယ်ကို ပိတ်လို့ မရပါ။" };
  const a = await loadAdmin(id);
  if (!a) return { ok: false, error: "Admin မတွေ့ပါ။" };
  // Billing staff can always be blocked; the last full admin cannot.
  if (blocked && a.role === "admin") {
    const others = await db
      .select({ id: user.id })
      .from(user)
      .where(and(eq(user.role, "admin"), ne(user.id, id), or(isNull(user.banned), eq(user.banned, false))));
    if (others.length === 0) return { ok: false, error: "နောက်ဆုံး admin ကို ပိတ်လို့ မရပါ။" };
  }
  const h = await headers();
  try {
    if (blocked) {
      await auth.api.banUser({ headers: h, body: { userId: id, banReason: "Blocked by Orange POS admin" } });
      await auth.api.revokeUserSessions({ headers: h, body: { userId: id } });
    } else {
      await auth.api.unbanUser({ headers: h, body: { userId: id } });
    }
  } catch {
    return { ok: false, error: "မလုပ်နိုင်ပါ။ ပြန်ကြိုးစားပါ။" };
  }
  await audit(null, me, blocked ? "admin.blocked" : "admin.unblocked", { admin: a.email });
  revalidatePath(PAGE);
  return { ok: true };
}
