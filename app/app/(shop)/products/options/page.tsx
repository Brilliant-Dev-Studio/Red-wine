import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { getOptionSets } from "@/lib/option-sets-data";
import { requireShop } from "@/lib/session";
import { OptionSetsView } from "./options-view";

export const metadata: Metadata = { title: "Size / အရောင် စာရင်း — EasyPOS" };

export default function OptionSetsPage() {
  return (
    <Suspense fallback={<OptionsSkeleton />}>
      <OptionSets />
    </Suspense>
  );
}

async function OptionSets() {
  const { shop } = await requireShop({ perm: "catalog" });
  const { sets, categories } = await getOptionSets(shop.id);
  return <OptionSetsView sets={sets} categories={categories} />;
}

function OptionsSkeleton() {
  return (
    <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-7 w-52" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <Skeleton className="h-12 w-40 rounded-full" />
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-[200px] rounded-3xl" />
        ))}
      </div>
    </div>
  );
}
