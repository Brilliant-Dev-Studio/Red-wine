import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { getCatalog } from "@/lib/catalog-data";
import { parseRange, presetLabel, fmtYmd } from "@/lib/date-range";
import { getProductErrors } from "@/lib/errors-data";
import { has, requireShop } from "@/lib/session";
import { ErrorsView, type PickItem } from "./view";

export const metadata: Metadata = { title: "Error ပစ္စည်း — EasyPOS" };

export default function ErrorsPage({ searchParams }: PageProps<"/app/products/errors">) {
  return (
    <Suspense fallback={<ErrorsSkeleton />}>
      <Body searchParams={searchParams} />
    </Suspense>
  );
}

async function Body({ searchParams }: { searchParams: PageProps<"/app/products/errors">["searchParams"] }) {
  const { shop, actor } = await requireShop({ perm: "inventory" });
  const showCost = has(actor, "viewCost");
  const sp = await searchParams;
  const range = parseRange(sp.range || sp.from ? sp : { range: "month" });
  const [raw, { rows }] = await Promise.all([getProductErrors(shop.id, range), getCatalog(shop.id, "product")]);
  // Without "viewCost" no loss figure (it is a buying cost) leaves the server.
  const data = showCost
    ? raw
    : { ...raw, loss: 0, previousLoss: 0, byReason: raw.byReason.map((r) => ({ ...r, loss: 0 })), byItem: raw.byItem.map((r) => ({ ...r, loss: 0 })), recent: raw.recent.map((r) => ({ ...r, loss: 0 })) };
  const items: PickItem[] = rows.map((r) => ({
    id: r.id,
    name: r.name,
    imageUrl: r.imageUrl,
    unit: r.unit,
    stock: r.stock ?? 0,
    variants: r.options.length ? r.variants.map((v) => ({ id: v.id, label: v.values.join(" / "), stock: v.stock })) : [],
  }));
  const item = typeof sp.item === "string" && items.some((i) => i.id === sp.item) ? sp.item : null;
  const period = range.preset === "custom" ? `${fmtYmd(range.from)} – ${fmtYmd(range.to)}` : presetLabel[range.preset];
  return <ErrorsView data={data} range={range} period={period} items={items} showCost={showCost} openFor={item} />;
}

function ErrorsSkeleton() {
  return (
    <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1.5">
          <Skeleton className="h-8 w-44" />
          <Skeleton className="h-4 w-64" />
        </div>
        <Skeleton className="h-12 w-72 rounded-full" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        <Skeleton className="h-[148px] rounded-3xl" />
        <Skeleton className="h-[148px] rounded-3xl" />
        <Skeleton className="h-[148px] rounded-3xl max-lg:col-span-2" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-[300px] rounded-3xl" />
        <Skeleton className="h-[300px] rounded-3xl" />
        <Skeleton className="h-[420px] rounded-3xl md:col-span-2" />
      </div>
    </div>
  );
}
