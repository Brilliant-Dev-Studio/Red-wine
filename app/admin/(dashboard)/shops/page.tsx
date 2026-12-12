import { Suspense } from "react";
import { Skeleton, SkeletonRow } from "@/app/_components/ui/skeleton";
import { requireAdmin } from "@/lib/session";
import { listShops } from "@/lib/shops-data";
import { getPackagePrices } from "@/lib/package-price";
import { NewShopButton } from "./new-shop";
import { ShopsTable } from "./shops-table";

export default function ShopsPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[clamp(1.5rem,2.6vw,2rem)]">ဆိုင်များ</h1>
          <p className="mt-1 text-[14.5px] text-ink-dim">ဆိုင်အကောင့် ဖွင့်၊ ပိတ်၊ ပြန်ဖွင့်ပါ။</p>
        </div>
        <Suspense fallback={<NewShopButton />}>
          <NewShop />
        </Suspense>
      </div>
      <div className="mt-6">
        <Suspense fallback={<ShopsSkeleton />}>
          <ShopsList />
        </Suspense>
      </div>
    </div>
  );
}

async function NewShop() {
  return <NewShopButton prices={await getPackagePrices()} />;
}

async function ShopsList() {
  await requireAdmin();
  const rows = await listShops();
  return <ShopsTable rows={rows} />;
}

/** Shaped like the filter row + list. */
function ShopsSkeleton() {
  return (
    <div aria-busy="true" aria-label="ဆိုင်စာရင်း ဖွင့်နေပါတယ်">
      <div className="flex flex-col gap-3 md:flex-row md:justify-between">
        <Skeleton className="h-12 w-full rounded-full md:w-80" />
        <div className="flex gap-1.5">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-11 w-24 rounded-full" />
          ))}
        </div>
      </div>
      <div className="mt-4 rounded-3xl bg-white px-5 py-2 ring-1 ring-black/[.06]">
        {[0, 1, 2, 3, 4].map((i) => (
          <SkeletonRow key={i} />
        ))}
      </div>
    </div>
  );
}
