import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "./db";
import { catalogItem, customer, itemUnit, itemVariant, staff, ticket, type TicketStatus } from "./db/schema";
import type { shop as shopTable } from "./db/schema";

/** What a printed queue ticket shows. No prices: it is a number to wait with. */
export type TicketPrint = {
  shop: string;
  number: number;
  status: TicketStatus;
  who: string | null;
  phone: string | null;
  note: string | null;
  at: string;
  lines: { name: string; qty: number; staff: string | null; minutes: number }[];
  minutes: number;
  /** Tickets still waiting ahead of this one (only while it waits). */
  ahead: number;
};

export async function getTicketPrint(shop: typeof shopTable.$inferSelect, id: string): Promise<TicketPrint | null> {
  const [t] = await db
    .select({
      number: ticket.number,
      status: ticket.status,
      name: ticket.name,
      customer: customer.name,
      phone: customer.phone,
      note: ticket.note,
      lines: ticket.lines,
      createdAt: ticket.createdAt,
    })
    .from(ticket)
    .leftJoin(customer, eq(ticket.customerId, customer.id))
    .where(and(eq(ticket.id, id), eq(ticket.shopId, shop.id)));
  if (!t) return null;

  const itemIds = [...new Set(t.lines.map((l) => l.itemId))];
  const staffIds = [...new Set(t.lines.map((l) => l.staffId).filter((x): x is string => !!x))];
  const [items, variants, units, people, waiting] = await Promise.all([
    itemIds.length ? db.select({ id: catalogItem.id, name: catalogItem.name, durationMin: catalogItem.durationMin }).from(catalogItem).where(inArray(catalogItem.id, itemIds)) : [],
    itemIds.length ? db.select({ id: itemVariant.id, values: itemVariant.values }).from(itemVariant).where(inArray(itemVariant.itemId, itemIds)) : [],
    itemIds.length ? db.select({ id: itemUnit.id, name: itemUnit.name }).from(itemUnit).where(inArray(itemUnit.itemId, itemIds)) : [],
    staffIds.length ? db.select({ id: staff.id, name: staff.name }).from(staff).where(and(eq(staff.shopId, shop.id), inArray(staff.id, staffIds))) : [],
    t.status === "waiting"
      ? db.select({ createdAt: ticket.createdAt }).from(ticket).where(and(eq(ticket.shopId, shop.id), eq(ticket.status, "waiting")))
      : [],
  ]);

  const lines = t.lines.map((l) => {
    const it = items.find((i) => i.id === l.itemId);
    const v = variants.find((x) => x.id === l.variantId);
    const u = units.find((x) => x.id === l.unitId);
    return {
      name: [it?.name ?? "(ဖျက်ထားပြီး)", v?.values.join(" / "), u?.name].filter(Boolean).join(" · "),
      qty: l.qty,
      staff: l.staffId ? (people.find((p) => p.id === l.staffId)?.name ?? null) : null,
      minutes: (it?.durationMin ?? 0) * l.qty,
    };
  });

  return {
    shop: shop.name,
    number: t.number,
    status: t.status,
    who: t.customer ?? t.name,
    phone: t.phone,
    note: t.note,
    at: t.createdAt.toISOString(),
    lines,
    minutes: lines.reduce((s, l) => s + l.minutes, 0),
    ahead: waiting.filter((w) => w.createdAt < t.createdAt).length,
  };
}
