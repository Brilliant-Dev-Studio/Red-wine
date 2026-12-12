import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { deliveryPrefill, isDeliveryTab, listDeliveries, PAGE_SIZE } from "@/lib/deliveries-data";
import { requireShop } from "@/lib/session";
import { DeliveriesView } from "./view";

export const metadata: Metadata = { title: "ပို့ဆောင်မှု — EasyPOS" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default function DeliveriesPage({ searchParams }: PageProps<"/app/deliveries">) {
  return (
    <Suspense fallback={<DeliveriesSkeleton />}>
      <DeliveriesData searchParams={searchParams} />
    </Suspense>
  );
}

async function DeliveriesData({ searchParams }: { searchParams: PageProps<"/app/deliveries">["searchParams"] }) {
  const { shop } = await requireShop();
  const sp = await searchParams;
  const tab = isDeliveryTab(one(sp.tab)) ? (one(sp.tab) as Parameters<typeof listDeliveries>[1]["tab"]) : "open";
  const q = one(sp.q).trim().slice(0, 60);
  const page = Math.max(1, Math.floor(Number(one(sp.page))) || 1);
  const newFor = one(sp.new);

  const [data, prefill] = await Promise.all([
    listDeliveries(shop.id, { tab, q, page }),
    /^[0-9a-f-]{36}$/i.test(newFor) ? deliveryPrefill(shop.id, newFor) : null,
  ]);

  return <DeliveriesView tab={tab} q={q} page={page} pages={Math.max(1, Math.ceil(data.total / PAGE_SIZE))} pageSize={PAGE_SIZE} {...data} prefill={prefill} />;
}

function DeliveriesSkeleton() {
  return (
    <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="space-y-4 sm:space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-9 w-40 rounded-xl" />
        <Skeleton className="h-12 w-44 rounded-full" />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-[88px] rounded-3xl" />
        ))}
      </div>
      <Skeleton className="h-12 w-full rounded-2xl" />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-[168px] rounded-3xl" />
        ))}
      </div>
    </div>
  );
}
