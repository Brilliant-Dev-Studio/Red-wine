import { and, asc, eq, gte, inArray, isNotNull, sql } from "drizzle-orm";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { startOf, todayYmd } from "@/lib/date-range";
import { db } from "@/lib/db";
import { catalogItem, customer, itemUnit, itemVariant, sale, saleItem, staff, ticket } from "@/lib/db/schema";
import { requireShop } from "@/lib/session";
import { QueueBoard, type BoardTicket, type StaffDay } from "./board";

export const metadata: Metadata = { title: "တန်းစီ (Queue) — EasyPOS" };

/** Request time, for elapsed timers on first paint (the page is per-request). */
const clock = () => Date.now();

export default function QueuePage() {
  return (
    <Suspense fallback={<QueueSkeleton />}>
      <QueueData />
    </Suspense>
  );
}

async function QueueData() {
  const { shop } = await requireShop();
  const today = startOf(todayYmd());
  const [open, people, doneToday, earned, tips] = await Promise.all([
    db
      .select({
        id: ticket.id,
        number: ticket.number,
        status: ticket.status,
        name: ticket.name,
        customer: customer.name,
        phone: customer.phone,
        note: ticket.note,
        lines: ticket.lines,
        createdAt: ticket.createdAt,
        startedAt: ticket.startedAt,
        finishedAt: ticket.finishedAt,
      })
      .from(ticket)
      .leftJoin(customer, eq(ticket.customerId, customer.id))
      .where(and(eq(ticket.shopId, shop.id), inArray(ticket.status, ["waiting", "serving", "ready"])))
      .orderBy(asc(ticket.createdAt)),
    db.select({ id: staff.id, name: staff.name }).from(staff).where(and(eq(staff.shopId, shop.id), eq(staff.status, "active"))).orderBy(asc(staff.name)),
    db
      .select({ status: ticket.status, n: sql<number>`count(*)::int` })
      .from(ticket)
      .where(and(eq(ticket.shopId, shop.id), gte(ticket.createdAt, today), inArray(ticket.status, ["paid", "cancelled"])))
      .groupBy(ticket.status),
    db
      .select({
        staffId: saleItem.staffId,
        jobs: sql<number>`sum(${saleItem.qty})::int`,
        sales: sql<number>`sum(${saleItem.qty} * ${saleItem.price})::int`,
        commission: sql<number>`sum(${saleItem.commission})::int`,
      })
      .from(saleItem)
      .innerJoin(sale, eq(saleItem.saleId, sale.id))
      .where(and(eq(saleItem.shopId, shop.id), isNotNull(saleItem.staffId), gte(sale.createdAt, today)))
      .groupBy(saleItem.staffId),
    db
      .select({ staffId: sale.tipStaffId, tip: sql<number>`sum(${sale.tip})::int` })
      .from(sale)
      .where(and(eq(sale.shopId, shop.id), isNotNull(sale.tipStaffId), gte(sale.createdAt, today)))
      .groupBy(sale.tipStaffId),
  ]);

  // Names and prices for what's on the tickets (estimate; checkout re-prices).
  const itemIds = [...new Set(open.flatMap((t) => t.lines.map((l) => l.itemId)))];
  const [items, variants, units] = itemIds.length
    ? await Promise.all([
        db.select({ id: catalogItem.id, name: catalogItem.name, kind: catalogItem.kind, price: catalogItem.price, durationMin: catalogItem.durationMin }).from(catalogItem).where(inArray(catalogItem.id, itemIds)),
        db.select({ id: itemVariant.id, values: itemVariant.values, price: itemVariant.price }).from(itemVariant).where(inArray(itemVariant.itemId, itemIds)),
        db.select({ id: itemUnit.id, name: itemUnit.name, price: itemUnit.price }).from(itemUnit).where(inArray(itemUnit.itemId, itemIds)),
      ])
    : [[], [], []];
  const staffName = new Map(people.map((p) => [p.id, p.name]));

  const tickets: BoardTicket[] = open.map((t) => {
    const lines = t.lines.map((l) => {
      const it = items.find((i) => i.id === l.itemId);
      const v = variants.find((x) => x.id === l.variantId);
      const u = units.find((x) => x.id === l.unitId);
      return {
        name: [it?.name ?? "(ဖျက်ထားပြီး)", v?.values.join(" / "), u?.name].filter(Boolean).join(" · "),
        qty: l.qty,
        amount: (u?.price ?? v?.price ?? it?.price ?? 0) * l.qty,
        minutes: (it?.durationMin ?? 0) * l.qty,
        service: it?.kind === "service",
        staffId: l.staffId,
        staff: l.staffId ? (staffName.get(l.staffId) ?? null) : null,
      };
    });
    return {
      id: t.id,
      number: t.number,
      status: t.status as BoardTicket["status"],
      who: t.customer ?? t.name,
      phone: t.phone,
      note: t.note,
      lines,
      total: lines.reduce((s, l) => s + l.amount, 0),
      minutes: lines.reduce((s, l) => s + l.minutes, 0),
      since: (t.status === "waiting" ? t.createdAt : t.status === "serving" ? (t.startedAt ?? t.createdAt) : (t.finishedAt ?? t.createdAt)).getTime(),
    };
  });

  const busy = new Set(tickets.filter((t) => t.status === "serving").flatMap((t) => t.lines.map((l) => l.staffId).filter(Boolean)));
  const staffDay: StaffDay[] = people
    .map((p) => {
      const e = earned.find((x) => x.staffId === p.id);
      return { id: p.id, name: p.name, busy: busy.has(p.id), jobs: e?.jobs ?? 0, sales: e?.sales ?? 0, commission: e?.commission ?? 0, tips: tips.find((x) => x.staffId === p.id)?.tip ?? 0 };
    })
    .sort((a, b) => b.commission + b.tips - (a.commission + a.tips) || b.sales - a.sales);

  return (
    <QueueBoard
      tickets={tickets}
      staff={staffDay}
      paidToday={doneToday.find((d) => d.status === "paid")?.n ?? 0}
      cancelledToday={doneToday.find((d) => d.status === "cancelled")?.n ?? 0}
      serverNow={clock()}
    />
  );
}

function QueueSkeleton() {
  return (
    <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-9 w-48 rounded-xl" />
        <Skeleton className="h-12 w-36 rounded-full" />
      </div>
      <Skeleton className="h-12 w-full rounded-2xl md:hidden" />
      <div className="grid gap-4 md:grid-cols-3">
        {[0, 1, 2].map((c) => (
          <div key={c} className={`space-y-3 rounded-3xl bg-white/60 p-3 ${c ? "hidden md:block" : ""}`}>
            <Skeleton className="h-6 w-28 rounded-lg" />
            {[0, 1].map((i) => (
              <Skeleton key={i} className="h-40 rounded-2xl" />
            ))}
          </div>
        ))}
      </div>
      <Skeleton className="h-48 rounded-3xl" />
    </div>
  );
}
