import { and, asc, eq, gte, lt, sql } from "drizzle-orm";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { addDays, startOf, todayYmd } from "@/lib/date-range";
import { db } from "@/lib/db";
import { appointment, catalogItem, customer, staff, ticket } from "@/lib/db/schema";
import { requireShop } from "@/lib/session";
import { AppointmentsView, type Booking } from "./view";

export const metadata: Metadata = { title: "ချိန်းဆိုမှု — EasyPOS" };

const isYmd = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

export default function AppointmentsPage({ searchParams }: PageProps<"/app/appointments">) {
  return (
    <Suspense fallback={<AppointmentsSkeleton />}>
      <AppointmentsData searchParams={searchParams} />
    </Suspense>
  );
}

async function AppointmentsData({ searchParams }: { searchParams: PageProps<"/app/appointments">["searchParams"] }) {
  const { shop } = await requireShop();
  const sp = await searchParams;
  const today = todayYmd();
  const date = isYmd(sp.date) ? sp.date : today;
  const dayStart = startOf(date);
  const stripFrom = addDays(date, -3);

  const [rows, strip, services, people, customers] = await Promise.all([
    db
      .select({
        id: appointment.id,
        customerId: appointment.customerId,
        customer: customer.name,
        customerPhone: customer.phone,
        name: appointment.name,
        phone: appointment.phone,
        staffId: appointment.staffId,
        itemIds: appointment.itemIds,
        startsAt: appointment.startsAt,
        durationMin: appointment.durationMin,
        status: appointment.status,
        note: appointment.note,
        ticketNo: ticket.number,
      })
      .from(appointment)
      .leftJoin(customer, eq(appointment.customerId, customer.id))
      .leftJoin(ticket, eq(appointment.ticketId, ticket.id))
      .where(and(eq(appointment.shopId, shop.id), gte(appointment.startsAt, dayStart), lt(appointment.startsAt, startOf(addDays(date, 1)))))
      .orderBy(asc(appointment.startsAt)),
    db
      .select({
        day: sql<string>`to_char(${appointment.startsAt} at time zone 'UTC' at time zone 'Asia/Yangon', 'YYYY-MM-DD')`,
        n: sql<number>`count(*)::int`,
      })
      .from(appointment)
      .where(
        and(
          eq(appointment.shopId, shop.id),
          gte(appointment.startsAt, startOf(stripFrom)),
          lt(appointment.startsAt, startOf(addDays(date, 4))),
          sql`${appointment.status} not in ('cancelled')`,
        ),
      )
      .groupBy(sql`1`),
    db
      .select({ id: catalogItem.id, name: catalogItem.name, price: catalogItem.price, durationMin: catalogItem.durationMin })
      .from(catalogItem)
      .where(and(eq(catalogItem.shopId, shop.id), eq(catalogItem.kind, "service")))
      .orderBy(asc(catalogItem.name)),
    db.select({ id: staff.id, name: staff.name }).from(staff).where(and(eq(staff.shopId, shop.id), eq(staff.status, "active"))).orderBy(asc(staff.name)),
    db.select({ id: customer.id, name: customer.name, phone: customer.phone }).from(customer).where(eq(customer.shopId, shop.id)).orderBy(asc(customer.name)).limit(2000),
  ]);

  const bookings: Booking[] = rows.map((r) => ({
    id: r.id,
    customerId: r.customerId,
    who: r.customer ?? r.name ?? "ဧည့်သည်",
    phone: r.customerPhone ?? r.phone,
    name: r.name,
    rawPhone: r.phone,
    staffId: r.staffId,
    itemIds: r.itemIds,
    startMin: Math.round((r.startsAt.getTime() - dayStart.getTime()) / 60_000),
    durationMin: r.durationMin,
    status: r.status,
    note: r.note,
    ticketNo: r.ticketNo,
  }));

  return (
    <AppointmentsView
      date={date}
      today={today}
      strip={Array.from({ length: 7 }, (_, i) => {
        const d = addDays(stripFrom, i);
        return { date: d, n: strip.find((s) => s.day === d)?.n ?? 0 };
      })}
      bookings={bookings}
      services={services}
      staff={people}
      customers={customers}
    />
  );
}

function AppointmentsSkeleton() {
  return (
    <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-9 w-44 rounded-xl" />
        <Skeleton className="h-12 w-32 rounded-full" />
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: 7 }, (_, i) => (
          <Skeleton key={i} className="h-[68px] rounded-2xl" />
        ))}
      </div>
      <div className="space-y-2.5 lg:hidden">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="hidden h-[640px] rounded-3xl lg:block" />
    </div>
  );
}
