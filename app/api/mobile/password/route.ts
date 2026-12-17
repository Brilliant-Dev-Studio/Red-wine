import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { user } from "@/lib/db/schema";
import { body, credential, json, mobileShop } from "@/lib/mobile";

export async function POST(request: Request) {
  const ctx = await mobileShop(request, true);
  if (ctx instanceof Response) return ctx;
  const headers = credential(request)?.headers;
  if (ctx.actor.kind !== "owner" || !headers) return json({ error: "ဆိုင်ရှင်သာ ပြောင်းနိုင်ပါသည်။" }, 403);
  const data = await body(request);
  if (typeof data?.current !== "string" || typeof data?.next !== "string" || data.next.length < 8 || data.next === data.current)
    return json({ error: "Password အသစ် အနည်းဆုံး ၈ လုံး ထည့်ပါ။" }, 400);
  try {
    await auth.api.changePassword({ headers, body: { currentPassword: data.current, newPassword: data.next, revokeOtherSessions: true } });
  } catch {
    return json({ error: "လက်ရှိ password ကို ပြန်စစ်ပါ။" }, 400);
  }
  await db.update(user).set({ mustChangePassword: false }).where(eq(user.id, ctx.actor.id));
  return json({ ok: true });
}
