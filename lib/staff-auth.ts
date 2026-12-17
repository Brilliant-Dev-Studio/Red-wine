import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, inArray, lt, sql } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { connection } from "next/server";
import { db } from "./db";
import { pinAttempt, shop, staff, staffSession, user } from "./db/schema";
import { verifyPin } from "./pin";

export const STAFF_COOKIE = "ep_staff";
const DAYS = 30;
const MAX_FAILS = 5;

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

/** The signed-in staff member and their shop, from the cookie. Null when absent, expired, disabled or the shop is suspended. */
export async function getStaffContext() {
  const token = (await cookies()).get(STAFF_COOKIE)?.value;
  return token ? staffForToken(token) : null;
}

export async function staffForToken(token: string) {
  await connection(); // the expiry check below reads the clock: request time only
  const id = sha(token);
  const [row] = await db
    .select({ session: staffSession, staff: { id: staff.id, name: staff.name, role: staff.role, status: staff.status, perms: staff.perms }, shop })
    .from(staffSession)
    .innerJoin(staff, eq(staffSession.staffId, staff.id))
    .innerJoin(shop, eq(staffSession.shopId, shop.id))
    .where(and(eq(staffSession.id, id), gt(staffSession.expiresAt, new Date())));
  if (!row || row.staff.status !== "active" || row.shop.status === "suspended") return null;
  // Keep "last seen" roughly fresh without a write on every request.
  if (Date.now() - row.session.lastSeenAt.getTime() > 5 * 60_000) {
    await db.update(staffSession).set({ lastSeenAt: new Date() }).where(eq(staffSession.id, id));
  }
  return { staff: row.staff, shop: row.shop };
}

async function clientKey(ownerId: string) {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
  return `${ownerId}:${ip}`;
}

export type StaffSignIn = { ok: true; shopName: string; staffName: string } | { ok: false; error: string; wait?: number };

const WRONG = "Email ဒါမှမဟုတ် PIN မှားနေပါတယ်။";

/** Shop owner's email + a staff PIN → a staff session cookie on this device. */
export async function signInStaff(emailInput: string, pinInput: string): Promise<StaffSignIn> {
  const result = await createStaffSession(emailInput, pinInput);
  if (!result.ok) return result;
  const { token, expiresAt, ...info } = result;
  (await cookies()).set(STAFF_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
  return info;
}

export async function createStaffSession(emailInput: string, pinInput: string): Promise<
  Extract<StaffSignIn, { ok: false }> | (Extract<StaffSignIn, { ok: true }> & { token: string; expiresAt: Date })
> {
  const email = emailInput.trim().toLowerCase();
  const pin = pinInput.replace(/[၀-၉]/g, (d) => String(d.charCodeAt(0) - 0x1040));
  if (!email || !/^\d{6}$/.test(pin)) return { ok: false, error: "Email နဲ့ PIN ၆ လုံး ထည့်ပါ။" };

  // The owner's email opens all their shops (main + branches); the PIN says
  // which person, and so which shop. PINs are unique across one owner's shops.
  const shops = await db
    .select({ shop })
    .from(user)
    .innerJoin(shop, eq(shop.ownerId, user.id))
    .where(and(sql`lower(${user.email}) = ${email}`, sql`coalesce(${user.role}, '') not in ('admin', 'billing')`));
  // Same answer for an unknown email as for a wrong PIN.
  if (!shops.length) return { ok: false, error: WRONG };
  const open = shops.map((r) => r.shop).filter((x) => x.status !== "suspended");
  if (!open.length) return { ok: false, error: "ဒီဆိုင်ကို ယာယီ ပိတ်ထားပါတယ်။ ဆိုင်ရှင်ကို မေးပါ။" };

  // Lockout is per owner + device, so trying each branch doesn't multiply the guesses.
  const key = await clientKey(shops[0].shop.ownerId);
  const [att] = await db.select().from(pinAttempt).where(eq(pinAttempt.key, key));
  if (att?.lockedUntil && att.lockedUntil > new Date()) {
    return { ok: false, error: "မှားတာ များလွန်းလို့ ခဏ စောင့်ပါ။", wait: Math.ceil((att.lockedUntil.getTime() - Date.now()) / 1000) };
  }

  const people = await db
    .select({ id: staff.id, name: staff.name, pinHash: staff.pinHash, shopId: staff.shopId })
    .from(staff)
    .where(and(inArray(staff.shopId, open.map((x) => x.id)), eq(staff.status, "active")));
  let match: (typeof people)[number] | null = null;
  for (const p of people) {
    if (await verifyPin(pin, p.pinHash)) {
      match = p;
      break;
    }
  }

  if (!match) {
    const fails = (att && att.updatedAt.getTime() > Date.now() - 15 * 60_000 ? att.fails : 0) + 1;
    // 5 wrong → 1 min, then doubling up to 15 min.
    const lock = fails >= MAX_FAILS ? new Date(Date.now() + Math.min(15, 2 ** (fails - MAX_FAILS)) * 60_000) : null;
    await db
      .insert(pinAttempt)
      .values({ key, fails, lockedUntil: lock, updatedAt: new Date() })
      .onConflictDoUpdate({ target: pinAttempt.key, set: { fails, lockedUntil: lock, updatedAt: new Date() } });
    const left = MAX_FAILS - fails;
    return { ok: false, error: lock ? "မှားတာ များလွန်းလို့ ခဏ စောင့်ပါ။" : left <= 2 ? `${WRONG} (${left} ခါ ကျန်)` : WRONG, wait: lock ? 60 : undefined };
  }
  const matchShop = match.shopId;
  const s = open.find((x) => x.id === matchShop)!;

  if (att) await db.delete(pinAttempt).where(eq(pinAttempt.key, key));
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + DAYS * 86_400_000);
  await db.insert(staffSession).values({ id: sha(token), staffId: match.id, shopId: s.id, expiresAt });
  await db.update(staff).set({ lastLoginAt: new Date() }).where(eq(staff.id, match.id));
  // Tidy expired sessions now and then.
  await db.delete(staffSession).where(lt(staffSession.expiresAt, new Date()));

  return { ok: true, shopName: s.name, staffName: match.name, token, expiresAt };
}

export async function revokeStaffToken(token: string) {
  await db.delete(staffSession).where(eq(staffSession.id, sha(token)));
}

export async function signOutStaff() {
  const jar = await cookies();
  const token = jar.get(STAFF_COOKIE)?.value;
  if (token) await revokeStaffToken(token);
  jar.delete(STAFF_COOKIE);
}

/** Sign a staff member out everywhere (disabled, PIN changed). */
export async function endStaffSessions(staffId: string) {
  await db.delete(staffSession).where(eq(staffSession.staffId, staffId));
}
