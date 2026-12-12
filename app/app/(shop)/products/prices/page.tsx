import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { getCatalog } from "@/lib/catalog-data";
import { has, requireShop } from "@/lib/session";
import { PricesView, type PriceRow } from "./view";

export const metadata: Metadata = { title: "ဈေးနှုန်း ပြင်မယ် — EasyPOS" };

/* Change many selling prices / buying costs at once (prices go up or down
   with the market). One row per item, per variant with its own price and
   per pack unit. ?cat=<id> opens on one category. */
export default function PricesPage({ searchParams }: PageProps<"/app/products/prices">) {
  return (
    <Suspense fallback={<PricesSkeleton />}>
      <Body searchParams={searchParams} />
    </Suspense>
  );
}

async function Body({ searchParams }: { searchParams: PageProps<"/app/products/prices">["searchParams"] }) {
  const [{ shop, actor }, sp] = await Promise.all([requireShop({ perm: "catalog" }), searchParams]);
  const { rows, categories } = await getCatalog(shop.id, "product");
  const showCost = has(actor, "viewCost");
  const out: PriceRow[] = [];
  for (const it of rows) {
    const common = { itemId: it.id, name: it.name, image: it.imageUrl, categoryId: it.categoryId, unit: it.unit };
    const inherit = it.variants.filter((v) => v.price === null).length;
    out.push({ ...common, key: `${it.id}:`, sub: "", detail: it.variants.length ? (inherit ? `မူလဈေး · ${inherit} မျိုး ဒီဈေးနဲ့ ရောင်း` : "မူလဈေး") : "", price: it.price, cost: showCost ? it.cost : null, factor: 1 });
    for (const v of it.variants)
      if (v.price !== null) out.push({ ...common, key: `${it.id}:v${v.id}`, sub: `v${v.id}`, detail: v.values.join(" / "), price: v.price, cost: null, factor: 1 });
    for (const u of it.units) if (u.id) out.push({ ...common, key: `${it.id}:u${u.id}`, sub: `u${u.id}`, detail: `${u.name} (${u.factor} ${it.unit})`, price: u.price, cost: null, factor: u.factor });
  }
  const costOf = new Map(rows.map((r) => [r.id, showCost ? r.cost : null]));
  const cat = typeof sp.cat === "string" ? sp.cat : null;
  return (
    <PricesView
      rows={out}
      itemCost={Object.fromEntries(costOf)}
      categories={categories.filter((c) => c.count > 0).map((c) => ({ id: c.id, name: c.name }))}
      showCost={showCost}
      initialCat={cat && categories.some((c) => c.id === cat) ? cat : null}
      initialQ={typeof sp.q === "string" ? sp.q.slice(0, 80) : ""}
    />
  );
}

function PricesSkeleton() {
  return (
    <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="space-y-4">
      <Skeleton className="h-14 w-72 max-w-full rounded-2xl" />
      <Skeleton className="h-28 w-full rounded-3xl" />
      <div className="space-y-px overflow-hidden rounded-3xl bg-white ring-1 ring-black/[.06]">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-[72px] rounded-none" />
        ))}
      </div>
    </div>
  );
}
