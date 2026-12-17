"use server";

import { and, eq, inArray, or, sql } from "drizzle-orm";
import { refreshShop as refresh } from "@/lib/session";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { appointment, sale, saleItem, shop as shopTable, staff, STAFF_ROLES, type StaffRole } from "@/lib/db/schema";
import { hashPin, newPin, verifyPin } from "@/lib/pin";
import { requireOwner } from "@/lib/session";
import { diffPerms, type Perms } from "@/lib/permissions";
import { STAFF_LIMITS } from "@/lib/pricing";
import { endStaffSessions } from "@/lib/staff-auth";

export type StaffResult = { ok: true; pin?: string } | { ok: false; error: string; field?: "name" | "pin" };

const WEAK = new Set(["000000", "111111", "222222", "333333", "444444", "555555", "666666", "777777", "888888", "999999", "123456", "654321", "121212", "112233"]);

async function owner() {
  const { session, shop } = await requireOwner();
  return { shop, actor: { id: session.user.id, name: session.user.name } };
}

/**
 * PINs must be unique across all of one owner's shops (main + branches): the
 * staff login is owner email + PIN, so the PIN alone picks the person and shop.
 */
async function pinTaken(shopId: string, pin: string, exceptId?: string) {
  const siblings = db
    .select({ id: shopTable.id })
    .from(shopTable)
    .where(sql`${shopTable.ownerId} = (select ${shopTable.ownerId} from ${shopTable} where ${shopTable.id} = ${shopId})`);
  const rows = await db.select({ id: staff.id, pinHash: staff.pinHash }).from(staff).where(inArray(staff.shopId, siblings));
  for (const r of rows) if (r.id !== exceptId && (await verifyPin(pin, r.pinHash))) return true;
  return false;
}

async function checkPin(shopId: string, pin: string | null, exceptId?: string): Promise<string | { error: string }> {
  if (pin === null) {
    for (let i = 0; i < 20; i++) {
      const p = newPin();
      if (!WEAK.has(p) && !(await pinTaken(shopId, p, exceptId))) return p;
    }
    return { error: "PIN မထုတ်နိုင်ပါ။ ထပ်စမ်းကြည့်ပါ။" };
  }
  if (!/^\d{6}$/.test(pin)) return { error: "PIN ဂဏန်း ၆ လုံး ထည့်ပါ။" };
  if (WEAK.has(pin)) return { error: "ဒီ PIN က ခန့်မှန်းရ လွယ်လွန်းပါတယ်။" };
  if (await pinTaken(shopId, pin, exceptId)) return { error: "ဒီ PIN ကို တခြား staff သုံးပြီးသားပါ။" };
  return pin;
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Error text when this shop has no free account for `role`, else null. Only
 * active staff take an account, so turning someone off frees theirs.
 * `exceptId` leaves out the person being changed. Locks the shop row so two
 * owners' devices can't both take the last account.
 */
async function noSeat(tx: Tx, shopId: string, role: StaffRole, exceptId?: string): Promise<string | null> {
  await tx.select({ id: shopTable.id }).from(shopTable).where(eq(shopTable.id, shopId)).for("update");
  const [{ n }] = await tx
    .select({ n: sql<number>`count(*)::int` })
    .from(staff)
    .where(and(eq(staff.shopId, shopId), eq(staff.role, role), eq(staff.status, "active"), exceptId ? sql`${staff.id} <> ${exceptId}` : undefined));
  const max = STAFF_LIMITS[role];
  if (n < max) return null;
  const label = role === "manager" ? "မန်နေဂျာ" : "ငွေကိုင်";
  return `${label} ${max} ယောက် ပြည့်နေပါပြီ။ တစ်ယောက်ကို ပိတ်ပြီးမှ ထပ်ထည့်ပါ၊ ဒါမှမဟုတ် EasyPOS ကို ဆက်သွယ်ပါ။`;
}

class SeatError extends Error {}

const cleanName = (s: string) => s.trim().replace(/\s+/g, " ").slice(0, 60);
const isRole = (r: string): r is StaffRole => (STAFF_ROLES as readonly string[]).includes(r);
const myanmarDigits = (s: string) => s.replace(/[၀-၉]/g, (d) => String(d.charCodeAt(0) - 0x1040));

export async function createStaff(input: { name: string; role: string; pin: string | null; perms?: Partial<Perms> }): Promise<StaffResult> {
  const { shop, actor } = await owner();
  const name = cleanName(input.name);
  if (!name) return { ok: false, error: "နာမည် ထည့်ပါ။", field: "name" };
  if (!isRole(input.role)) return { ok: false, error: "ရာထူး ရွေးပါ။" };
  const [dup] = await db.select({ id: staff.id }).from(staff).where(and(eq(staff.shopId, shop.id), sql`lower(${staff.name}) = lower(${name})`));
  if (dup) return { ok: false, error: "ဒီနာမည်နဲ့ staff ရှိပြီးသားပါ။", field: "name" };
  const pin = await checkPin(shop.id, input.pin === null ? null : myanmarDigits(input.pin));
  if (typeof pin !== "string") return { ok: false, error: pin.error, field: "pin" };

  const role = input.role;
  const pinHash = await hashPin(pin);
  const full = await db.transaction(async (tx) => {
    const err = await noSeat(tx, shop.id, role);
    if (err) return err;
    await tx.insert(staff).values({ shopId: shop.id, name, role, perms: diffPerms(role, input.perms ?? {}), pinHash });
    return null;
  });
  if (full) return { ok: false, error: full };
  await audit(shop.id, actor, "staff.added", { staff: name });
  refresh();
  return { ok: true, pin };
}

export async function updateStaff(input: { id: string; name: string; role: string; perms?: Partial<Perms> }): Promise<StaffResult> {
  const { shop, actor } = await owner();
  const name = cleanName(input.name);
  if (!name) return { ok: false, error: "နာမည် ထည့်ပါ။", field: "name" };
  if (!isRole(input.role)) return { ok: false, error: "ရာထူး ရွေးပါ။" };
  const [dup] = await db
    .select({ id: staff.id })
    .from(staff)
    .where(and(eq(staff.shopId, shop.id), sql`lower(${staff.name}) = lower(${name})`, sql`${staff.id} <> ${input.id}`));
  if (dup) return { ok: false, error: "ဒီနာမည်နဲ့ staff ရှိပြီးသားပါ။", field: "name" };
  const role = input.role;
  let row: { id: string } | undefined;
  try {
    row = await db.transaction(async (tx) => {
      const [cur] = await tx.select({ role: staff.role, status: staff.status }).from(staff).where(and(eq(staff.id, input.id), eq(staff.shopId, shop.id)));
      // Moving an active person to the other role needs a free account there.
      if (cur && cur.status === "active" && cur.role !== role) {
        const err = await noSeat(tx, shop.id, role, input.id);
        if (err) throw new SeatError(err);
      }
      const [r] = await tx
        .update(staff)
        .set({ name, role, perms: diffPerms(role, input.perms ?? {}) })
        .where(and(eq(staff.id, input.id), eq(staff.shopId, shop.id)))
        .returning({ id: staff.id });
      return r;
    });
  } catch (e) {
    if (e instanceof SeatError) return { ok: false, error: e.message };
    throw e;
  }
  if (!row) return { ok: false, error: "Staff မတွေ့ပါ။" };
  await audit(shop.id, actor, "staff.updated", { staff: name, role: input.role, perms: JSON.stringify(diffPerms(input.role, input.perms ?? {})) });
  refresh();
  return { ok: true };
}

export async function setStaffActive(id: string, active: boolean): Promise<StaffResult> {
  const { shop, actor } = await owner();
  let row: { name: string } | undefined;
  try {
    row = await db.transaction(async (tx) => {
      if (active) {
        const [cur] = await tx.select({ role: staff.role, status: staff.status }).from(staff).where(and(eq(staff.id, id), eq(staff.shopId, shop.id)));
        if (cur && cur.status !== "active") {
          const err = await noSeat(tx, shop.id, cur.role, id);
          if (err) throw new SeatError(err);
        }
      }
      const [r] = await tx
        .update(staff)
        .set({ status: active ? "active" : "disabled" })
        .where(and(eq(staff.id, id), eq(staff.shopId, shop.id)))
        .returning({ name: staff.name });
      return r;
    });
  } catch (e) {
    if (e instanceof SeatError) return { ok: false, error: e.message };
    throw e;
  }
  if (!row) return { ok: false, error: "Staff မတွေ့ပါ။" };
  if (!active) await endStaffSessions(id);
  await audit(shop.id, actor, active ? "staff.enabled" : "staff.disabled", { staff: row.name });
  refresh();
  return { ok: true };
}

/** New PIN — typed by the owner, or generated. Shown once; only its hash is stored. */
export async function resetStaffPin(id: string, pinInput: string | null): Promise<StaffResult> {
  const { shop, actor } = await owner();
  const [m] = await db.select({ name: staff.name }).from(staff).where(and(eq(staff.id, id), eq(staff.shopId, shop.id)));
  if (!m) return { ok: false, error: "Staff မတွေ့ပါ။" };
  const pin = await checkPin(shop.id, pinInput === null ? null : myanmarDigits(pinInput), id);
  if (typeof pin !== "string") return { ok: false, error: pin.error, field: "pin" };
  await db.update(staff).set({ pinHash: await hashPin(pin) }).where(eq(staff.id, id));
  // The old PIN's sessions end too.
  await endStaffSessions(id);
  await audit(shop.id, actor, "staff.pin_reset", { staff: m.name });
  return { ok: true, pin };
}

/** Only staff with no history can be deleted; the rest are turned off so reports keep their names. */
export async function deleteStaff(id: string): Promise<StaffResult> {
  const { shop, actor } = await owner();
  const [m] = await db.select({ name: staff.name }).from(staff).where(and(eq(staff.id, id), eq(staff.shopId, shop.id)));
  if (!m) return { ok: false, error: "Staff မတွေ့ပါ။" };
  const [used] = await db
    .select({ n: sql<number>`1` })
    .from(sale)
    .where(and(eq(sale.shopId, shop.id), or(eq(sale.staffId, id), eq(sale.tipStaffId, id))))
    .limit(1);
  const [usedLine] = await db.select({ n: sql<number>`1` }).from(saleItem).where(eq(saleItem.staffId, id)).limit(1);
  const [usedAppt] = await db.select({ n: sql<number>`1` }).from(appointment).where(eq(appointment.staffId, id)).limit(1);
  if (used || usedLine || usedAppt) return { ok: false, error: "ဒီ staff မှာ အရောင်း/ချိန်းဆိုမှု မှတ်တမ်း ရှိလို့ ဖျက်မရပါ။ ပိတ်ထားလိုက်ပါ။" };
  await db.delete(staff).where(eq(staff.id, id));
  await audit(shop.id, actor, "staff.removed", { staff: m.name });
  refresh();
  return { ok: true };
}
