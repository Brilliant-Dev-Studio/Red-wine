import { Suspense } from "react";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { getCatalog } from "@/lib/catalog-data";
import { buildOptionLibrary } from "@/lib/option-library";
import { getOptionSets } from "@/lib/option-sets-data";
import type { ItemKind } from "@/lib/db/schema";
import { has, requireShop } from "@/lib/session";
import { CatalogView } from "./catalog-view";

type Search = Promise<Record<string, string | string[] | undefined>>;

/** Shared by /app/products and /app/services. */
export function CatalogPage({ kind, searchParams }: { kind: ItemKind; searchParams: Search }) {
  return (
    <Suspense fallback={<CatalogSkeleton />}>
      <Catalog kind={kind} searchParams={searchParams} />
    </Suspense>
  );
}

async function Catalog({ kind, searchParams }: { kind: ItemKind; searchParams: Search }) {
  const { shop, actor } = await requireShop({ perm: "catalog" });
  const showCost = has(actor, "viewCost");
  const [{ q, cat, create }, { rows: all, categories }, { sets }] = await Promise.all([searchParams, getCatalog(shop.id, kind), kind === "product" ? getOptionSets(shop.id) : { sets: [] }]);
  // Without "viewCost" buying costs never reach the browser.
  const rows = showCost ? all : all.map((r) => ({ ...r, cost: 0 }));
  return (
    <CatalogView
      key={create === "1" ? "create" : "list"}
      initialCreate={create === "1"}
      kind={kind}
      businessType={shop.businessType}
      rows={rows}
      categories={categories}
      library={buildOptionLibrary(rows, sets)}
      initialQuery={typeof q === "string" ? q : ""}
      initialCat={typeof cat === "string" && (cat === "none" || categories.some((c) => c.id === cat)) ? cat : ""}
      showCost={showCost}
    />
  );
}

function CatalogSkeleton() {
  return (
    <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1.5">
          <Skeleton className="h-7 w-44" />
          <Skeleton className="h-4 w-56" />
        </div>
        <Skeleton className="h-11 w-40 rounded-full" />
      </div>
      <Skeleton className="h-[124px] w-full rounded-3xl" />
      <div className="space-y-2 md:hidden">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-[70px] w-full rounded-2xl" />
        ))}
      </div>
      <div className="hidden space-y-px overflow-hidden rounded-3xl md:block">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-[68px] w-full rounded-none" />
        ))}
      </div>
    </div>
  );
}
