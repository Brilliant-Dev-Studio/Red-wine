import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { getCatalog } from "@/lib/catalog-data";
import { db } from "@/lib/db";
import { customer, pendingBill, staff, ticket } from "@/lib/db/schema";
import { has, requireShop } from "@/lib/session";
import { tillConfig } from "@/lib/shop-settings";
import { Pos } from "./pos";

export const metadata: Metadata = { title: "အရောင်း (POS) — EasyPOS" };

export default function PosPage({ searchParams }: PageProps<"/app/pos">) {
  return (
    <Suspense fallback={<PosSkeleton />}>
      <PosData searchParams={searchParams} />
    </Suspense>
  );
}

async function PosData({ searchParams }: { searchParams: PageProps<"/app/pos">["searchParams"] }) {
  const { shop, actor } = await requireShop();
  const sp = await searchParams;
  const ticketId = typeof sp.ticket === "string" ? sp.ticket : null;
  const pendingId = typeof sp.pending === "string" ? sp.pending : null;
  const [products, services, customers, people, [open], held] = await Promise.all([
    getCatalog(shop.id, "product"),
    getCatalog(shop.id, "service"),
    db.select({ id: customer.id, name: customer.name, phone: customer.phone }).from(customer).where(eq(customer.shopId, shop.id)).orderBy(asc(customer.name)).limit(2000),
    db.select({ id: staff.id, name: staff.name }).from(staff).where(and(eq(staff.shopId, shop.id), eq(staff.status, "active"))).orderBy(asc(staff.name)),
    ticketId
      ? db
          .select({ id: ticket.id, number: ticket.number, customerId: ticket.customerId, name: ticket.name, note: ticket.note, lines: ticket.lines })
          .from(ticket)
          .where(and(eq(ticket.id, ticketId), eq(ticket.shopId, shop.id), inArray(ticket.status, ["waiting", "serving", "ready"])))
      : [undefined],
    db
      .select({
        id: pendingBill.id,
        number: pendingBill.number,
        customerId: pendingBill.customerId,
        name: pendingBill.name,
        note: pendingBill.note,
        lines: pendingBill.lines,
        discount: pendingBill.discount,
        extras: pendingBill.extras,
        createdBy: pendingBill.createdBy,
        minutesAgo: sql<number>`greatest(0, floor(extract(epoch from now() - ${pendingBill.updatedAt}) / 60))::int`,
      })
      .from(pendingBill)
      .where(and(eq(pendingBill.shopId, shop.id), eq(pendingBill.status, "open")))
      .orderBy(desc(pendingBill.updatedAt))
      .limit(50),
  ]);
  // Service shops sell services first; shops and online sellers lead with products.
  // Services are switched off for now: the till sells products only.
  void services;
  const all = products.rows;
  // The till never needs buying costs; keep them off the device unless this person may see them.
  const items = has(actor, "viewCost") ? all : all.map((i) => ({ ...i, cost: 0 }));
  const cats = new Map<string, string>();
  for (const c of products.categories) if (c.count > 0) cats.set(c.id, c.name);
  return (
    <Pos
      key={open?.id ?? pendingId ?? "new"}
      items={items}
      staff={people}
      ticket={open ?? null}
      pending={held}
      openPendingId={pendingId}
      categories={[...cats].map(([id, name]) => ({ id, name }))}
      customers={customers}
      can={{ discount: has(actor, "discount"), credit: has(actor, "sellOnCredit") }}
      till={tillConfig(shop)}
    />
  );
}

function PosSkeleton() {
  return (
    <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="md:grid md:grid-cols-[minmax(0,1fr)_340px] md:gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-3">
        <Skeleton className="h-14 w-full rounded-2xl" />
        <div className="flex gap-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-10 w-24 rounded-full" />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 xl:grid-cols-4 2xl:grid-cols-5">
          {Array.from({ length: 12 }, (_, i) => (
            <Skeleton key={i} className="aspect-[5/6] rounded-[20px]" />
          ))}
        </div>
      </div>
      <Skeleton className="hidden h-[calc(100svh-120px)] rounded-3xl md:block" />
    </div>
  );
}
