"use server";

import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { user } from "@/lib/db/schema";
import { requireOwner } from "@/lib/session";

export type PasswordState = { error: string; field?: "current" | "next" | "confirm" } | null;

export async function changeOwnPassword(_prev: PasswordState, form: FormData): Promise<PasswordState> {
  const { session } = await requireOwner({ allowPasswordChange: true });
  if (session.session.impersonatedBy) return { error: "Admin အနေနဲ့ ဝင်ကြည့်နေချိန် ဆိုင်ရှင် password ပြောင်းလို့ မရပါ။" };
  const current = String(form.get("current") ?? "");
  const next = String(form.get("next") ?? "");
  const confirm = String(form.get("confirm") ?? "");

  if (!current) return { error: "လက်ရှိ password ထည့်ပါ။", field: "current" };
  if (next.length < 8) return { error: "Password အသစ်က အနည်းဆုံး ၈ လုံး ရှိရပါမယ်။", field: "next" };
  if (next === current) return { error: "Password အသစ်က ဟောင်းနဲ့ မတူရပါ။", field: "next" };
  if (next !== confirm) return { error: "Password နှစ်ခု မတူပါ။", field: "confirm" };

  const wasForced = !!session.user.mustChangePassword;
  // Clear the flag first: changePassword issues a fresh session whose cookie
  // cache is read from the database, so it must already see the new value.
  if (wasForced) await db.update(user).set({ mustChangePassword: false }).where(eq(user.id, session.user.id));
  try {
    await auth.api.changePassword({ headers: await headers(), body: { currentPassword: current, newPassword: next, revokeOtherSessions: true } });
  } catch {
    if (wasForced) await db.update(user).set({ mustChangePassword: true }).where(eq(user.id, session.user.id));
    return { error: "လက်ရှိ password မှားနေပါတယ်။", field: "current" };
  }
  redirect("/app");
}
