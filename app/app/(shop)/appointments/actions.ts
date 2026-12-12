"use server";

import { and, eq, gte, inArray, lt, ne, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { startOf, todayYmd } from "@/lib/date-range";
import { db } from "@/lib/db";
import { appointment, catalogItem, customer, shop as shopTable, staff, ticket, type AppointmentStatus } from "@/lib/db/schema";
import { requireShop } from "@/lib/session";

export type AppointmentInput = {
  id: string | null;
  customerId: string | null;
  name: string;
  phone: string;
  staffId: string | null;
  itemIds: string[];
  /** YYYY-MM-DD (Yangon) */
  date: string;
  /** HH:MM (Yangon) */
  time: string;
  durationMin: number;
  note: string;
};

type Result = { ok: true } | { ok: false; error: string };

const isYmd = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

/** Yangon date + time → instant. */
function instant(date: string, time: string) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(time);
  if (!isYmd(date) || !m || +m[1] > 23 || +m[2] > 59) return null;
  return new Date(startOf(date).getTime() + (+m[1] * 60 + +m[2]) * 60_000);
}

export async function saveAppointment(input: AppointmentInput): Promise<Result> {
  const { shop } = await requireShop();
  const at = instant(input.date, input.time);
  if (!at) return { ok: false, error: "ရက် / အချိန် မှန်အောင် ရွေးပါ။" };
  const duration = Math.round(input.durationMin);
  if (!Number.isFinite(duration) || duration < 5 || duration > 12 * 60) return { ok: false, error: "ကြာချိန် ၅ မိနစ်ကနေ ၁၂ နာရီအတွင်း ထည့်ပါ။" };
  const name = input.name.trim().slice(0, 80);
  if (!input.customerId && !name) return { ok: false, error: "ဖောက်သည် ရွေးပါ ဒါမှမဟုတ် နာမည် ထည့်ပါ။" };
  const itemIds = [...new Set(input.itemIds)].slice(0, 20);

  const [items, who, cust] = await Promise.all([
    itemIds.length ? db.select({ id: catalogItem.id }).from(catalogItem).where(and(eq(catalogItem.shopId, shop.id), inArray(catalogItem.id, itemIds))) : [],
    input.staffId ? db.select({ id: staff.id }).from(staff).where(and(eq(staff.id, input.staffId), eq(staff.shopId, shop.id), eq(staff.status, "active"))) : [],
    input.customerId ? db.select({ id: customer.id }).from(customer).where(and(eq(customer.id, input.customerId), eq(customer.shopId, shop.id))) : [],
  ]);
  if (items.length !== itemIds.length) return { ok: false, error: "ဝန်ဆောင်မှု တစ်ခု ဖျက်ထားပြီးပါပြီ။" };
  if (input.staffId && !who.length) return { ok: false, error: "ဝန်ထမ်းကို ရှာမတွေ့ပါ။" };
  if (input.customerId && !cust.length) return { ok: false, error: "ဖောက်သည်ကို ရှာမတွေ့ပါ။" };

  // One person can't be in two chairs: block overlapping bookings for the same staff.
  if (input.staffId) {
    const end = new Date(at.getTime() + duration * 60_000);
    const [clash] = await db
      .select({ id: appointment.id })
      .from(appointment)
      .where(
        and(
          eq(appointment.shopId, shop.id),
          eq(appointment.staffId, input.staffId),
          inArray(appointment.status, ["booked", "arrived"]),
          lt(appointment.startsAt, end),
          sql`${appointment.startsAt} + make_interval(mins => ${appointment.durationMin}) > ${at}`,
          input.id ? ne(appointment.id, input.id) : undefined,
        ),
      )
      .limit(1);
    if (clash) return { ok: false, error: "ဒီဝန်ထမ်းမှာ အဲဒီအချိန် ချိန်းထားပြီးသား ရှိပါတယ်။" };
  }

  const values = {
    customerId: input.customerId,
    name: input.customerId ? null : name,
    phone: input.customerId ? null : input.phone.replace(/[^\d+]/g, "").slice(0, 20) || null,
    staffId: input.staffId,
    itemIds,
    startsAt: at,
    durationMin: duration,
    note: input.note.trim().slice(0, 300) || null,
  };
  if (input.id) {
    const done = await db
      .update(appointment)
      .set(values)
      .where(and(eq(appointment.id, input.id), eq(appointment.shopId, shop.id), eq(appointment.status, "booked")))
      .returning({ id: appointment.id });
    if (!done.length) return { ok: false, error: "ဒီချိန်းဆိုမှုကို ပြင်လို့ မရတော့ပါ။" };
  } else {
    await db.insert(appointment).values({ ...values, shopId: shop.id });
  }
  refresh();
  return { ok: true };
}

const MOVES: Partial<Record<AppointmentStatus, AppointmentStatus[]>> = {
  booked: ["no_show", "cancelled"],
  no_show: ["booked"],
  cancelled: ["booked"],
};

export async function setAppointmentStatus(id: string, to: "booked" | "no_show" | "cancelled"): Promise<Result> {
  const { shop } = await requireShop();
  const [a] = await db.select({ status: appointment.status }).from(appointment).where(and(eq(appointment.id, id), eq(appointment.shopId, shop.id)));
  if (!a) return { ok: false, error: "ရှာမတွေ့ပါ။" };
  if (!MOVES[a.status]?.includes(to)) return { ok: false, error: "ဒီအဆင့်ကို မပြောင်းနိုင်ပါ။" };
  await db.update(appointment).set({ status: to }).where(and(eq(appointment.id, id), eq(appointment.shopId, shop.id)));
  refresh();
  return { ok: true };
}

/** The customer is here: open a queue ticket with the booked services and staff. */
export async function checkIn(id: string): Promise<{ ok: true; number: number } | { ok: false; error: string }> {
  const { shop } = await requireShop();
  const res = await db.transaction(async (tx) => {
    await tx.select({ id: shopTable.id }).from(shopTable).where(eq(shopTable.id, shop.id)).for("update");
    const [a] = await tx.select().from(appointment).where(and(eq(appointment.id, id), eq(appointment.shopId, shop.id))).for("update");
    if (!a || a.status !== "booked") return null;
    const live = a.itemIds.length
      ? await tx.select({ id: catalogItem.id }).from(catalogItem).where(and(eq(catalogItem.shopId, shop.id), inArray(catalogItem.id, a.itemIds)))
      : [];
    const [{ next }] = await tx
      .select({ next: sql<number>`coalesce(max(${ticket.number}), 0)::int + 1` })
      .from(ticket)
      .where(and(eq(ticket.shopId, shop.id), gte(ticket.createdAt, startOf(todayYmd()))));
    const [t] = await tx
      .insert(ticket)
      .values({
        shopId: shop.id,
        number: next,
        customerId: a.customerId,
        name: a.customerId ? null : a.name,
        note: [a.phone, a.note].filter(Boolean).join(" · ") || null,
        lines: live.map((i) => ({ itemId: i.id, variantId: null, unitId: null, qty: 1, staffId: a.staffId })),
      })
      .returning({ id: ticket.id, number: ticket.number });
    await tx.update(appointment).set({ status: "arrived", ticketId: t.id }).where(eq(appointment.id, a.id));
    return t;
  });
  if (!res) return { ok: false, error: "ဒီချိန်းဆိုမှုက check-in လုပ်ပြီးသား / ပယ်ဖျက်ထားပါတယ်။" };
  refresh();
  return { ok: true, number: res.number };
}
