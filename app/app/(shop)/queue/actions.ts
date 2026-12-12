"use server";

import { and, eq, gte, inArray, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { startOf, todayYmd } from "@/lib/date-range";
import { db } from "@/lib/db";
import { catalogItem, customer, shop as shopTable, staff, ticket, type TicketLine, type TicketStatus } from "@/lib/db/schema";
import { requireShop } from "@/lib/session";

export type TicketInput = {
  id: string | null;
  lines: TicketLine[];
  customerId: string | null;
  /** Walk-in name (no customer record). */
  name: string;
  note: string;
};

export type TicketResult = { ok: true; id: string; number: number } | { ok: false; error: string };

const isInt = (n: unknown, min: number, max: number) => typeof n === "number" && Number.isInteger(n) && n >= min && n <= max;

/** Create or update an open ticket (the queue). Prices are taken at checkout. */
export async function saveTicket(input: TicketInput): Promise<TicketResult> {
  const { shop } = await requireShop();
  const lines = (input.lines ?? [])
    .filter((l) => l && typeof l.itemId === "string" && isInt(l.qty, 1, 100_000))
    .map((l) => ({ itemId: l.itemId, variantId: l.variantId ?? null, unitId: l.unitId ?? null, qty: l.qty, staffId: l.staffId ?? null }));
  if (!lines.length) return { ok: false, error: "ဝန်ဆောင်မှု တစ်ခုခု ထည့်ပါ။" };
  if (lines.length > 100) return { ok: false, error: "Ticket တစ်ခုမှာ ၁၀၀ ထက် မထည့်နိုင်ပါ။" };

  const itemIds = [...new Set(lines.map((l) => l.itemId))];
  const staffIds = [...new Set(lines.map((l) => l.staffId).filter((x): x is string => !!x))];
  const [items, people, cust] = await Promise.all([
    db.select({ id: catalogItem.id }).from(catalogItem).where(and(eq(catalogItem.shopId, shop.id), inArray(catalogItem.id, itemIds))),
    staffIds.length ? db.select({ id: staff.id }).from(staff).where(and(eq(staff.shopId, shop.id), inArray(staff.id, staffIds))) : [],
    input.customerId ? db.select({ id: customer.id }).from(customer).where(and(eq(customer.id, input.customerId), eq(customer.shopId, shop.id))) : [],
  ]);
  if (items.length !== itemIds.length) return { ok: false, error: "ပစ္စည်း / ဝန်ဆောင်မှု တစ်ခု ဖျက်ထားပြီးပါပြီ။" };
  if (people.length !== staffIds.length) return { ok: false, error: "ဝန်ထမ်းကို ရှာမတွေ့ပါ — ပြန်ရွေးပါ။" };
  if (input.customerId && !cust.length) return { ok: false, error: "ဖောက်သည်ကို ရှာမတွေ့ပါ။" };

  const values = {
    lines,
    customerId: input.customerId,
    name: input.customerId ? null : input.name.trim().slice(0, 60) || null,
    note: input.note.trim().slice(0, 300) || null,
  };

  const res = await db.transaction(async (tx) => {
    if (input.id) {
      const [t] = await tx
        .update(ticket)
        .set(values)
        .where(and(eq(ticket.id, input.id), eq(ticket.shopId, shop.id), inArray(ticket.status, ["waiting", "serving", "ready"])))
        .returning({ id: ticket.id, number: ticket.number });
      return t ?? null;
    }
    // Numbers restart each day; the shop lock keeps two tills from sharing one.
    await tx.select({ id: shopTable.id }).from(shopTable).where(eq(shopTable.id, shop.id)).for("update");
    const [{ next }] = await tx
      .select({ next: sql<number>`coalesce(max(${ticket.number}), 0)::int + 1` })
      .from(ticket)
      .where(and(eq(ticket.shopId, shop.id), gte(ticket.createdAt, startOf(todayYmd()))));
    const [t] = await tx.insert(ticket).values({ ...values, shopId: shop.id, number: next }).returning({ id: ticket.id, number: ticket.number });
    return t;
  });
  if (!res) return { ok: false, error: "ဒီ ticket က ပိတ်ပြီးသားပါ။" };
  refresh();
  return { ok: true, ...res };
}

const MOVES: Record<Exclude<TicketStatus, "paid">, TicketStatus[]> = {
  waiting: ["serving", "cancelled"],
  serving: ["waiting", "ready", "cancelled"],
  ready: ["serving", "cancelled"],
  cancelled: ["waiting"],
};

/** Move a ticket along the board. Paying happens in checkout. */
export async function moveTicket(id: string, to: Exclude<TicketStatus, "paid">): Promise<{ ok: boolean; error?: string }> {
  const { shop } = await requireShop();
  if (!(to in MOVES)) return { ok: false, error: "မှားနေပါတယ်။" };
  const [t] = await db.select({ status: ticket.status, startedAt: ticket.startedAt }).from(ticket).where(and(eq(ticket.id, id), eq(ticket.shopId, shop.id)));
  if (!t || t.status === "paid") return { ok: false, error: "Ticket ကို ရှာမတွေ့ပါ / ငွေရှင်းပြီးသားပါ။" };
  if (!MOVES[t.status as Exclude<TicketStatus, "paid">].includes(to)) return { ok: false, error: "ဒီအဆင့်ကို မရွှေ့နိုင်ပါ။" };
  const now = new Date();
  await db
    .update(ticket)
    .set({
      status: to,
      startedAt: to === "serving" ? (t.startedAt ?? now) : to === "waiting" ? null : t.startedAt,
      finishedAt: to === "ready" || to === "cancelled" ? now : null,
    })
    .where(and(eq(ticket.id, id), eq(ticket.shopId, shop.id)));
  refresh();
  return { ok: true };
}
