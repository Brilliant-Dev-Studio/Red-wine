import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { getCategories } from "@/lib/categories-data";
import { has, requireShop } from "@/lib/session";
import { CategoriesView } from "./view";

export const metadata: Metadata = { title: "အုပ်စုများ — EasyPOS" };

export default function CategoriesPage() {
  return (
    <Suspense fallback={<CategoriesSkeleton />}>
      <Body />
    </Suspense>
  );
}

async function Body() {
  const { shop, actor } = await requireShop({ perm: "catalog" });
  const { cards, total } = await getCategories(shop.id);
  // Stock value is a selling-price figure, but keep it with the cost-viewers like the product list does.
  const showValue = has(actor, "viewCost");
  return <CategoriesView cards={showValue ? cards : cards.map((c) => ({ ...c, stockValue: 0 }))} total={total} showValue={showValue} />;
}

function CategoriesSkeleton() {
  return (
    <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1.5">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-4 w-64" />
        </div>
        <Skeleton className="h-12 w-40 rounded-full" />
      </div>
      <div className="grid gap-3 sm:gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-[248px] rounded-3xl" />
        ))}
      </div>
    </div>
  );
}
