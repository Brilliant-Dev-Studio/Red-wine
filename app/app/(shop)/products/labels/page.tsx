import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { getCatalog } from "@/lib/catalog-data";
import { isStickerSize, labelLines, parsePicks, type LabelPick } from "@/lib/labels";
import { requireShop } from "@/lib/session";
import { LabelsView } from "./view";

export const metadata: Metadata = { title: "ဈေးနှုန်း / Barcode Label — EasyPOS" };

/* Pick products for price / barcode stickers, then open /app/print/labels.
   ?item=<id> preselects one item (from its detail page); the print page's
   "ပြန်ပြင်မယ်" link comes back with ?items=&size=&price=&shop=. */
export default function LabelsPage({ searchParams }: PageProps<"/app/products/labels">) {
  return (
    <Suspense fallback={<LabelsSkeleton />}>
      <Body searchParams={searchParams} />
    </Suspense>
  );
}

async function Body({ searchParams }: { searchParams: PageProps<"/app/products/labels">["searchParams"] }) {
  const [{ shop }, sp] = await Promise.all([requireShop({ perm: "catalog" }), searchParams]);
  const { rows } = await getCatalog(shop.id, "product");
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : sp[k]);
  const images = new Map(rows.map((r) => [r.id, r.imageUrl]));
  const lines = labelLines(rows).map((l) => ({ ...l, image: images.get(l.itemId) ?? null }));
  const known = new Set(lines.map((l) => l.key));

  let picks: LabelPick[] = parsePicks(one("items")).filter((p) => known.has(`${p.itemId}:${p.sub}`));
  const item = one("item");
  if (!picks.length && item) picks = lines.filter((l) => l.itemId === item).map((l) => ({ itemId: l.itemId, sub: l.sub, copies: 1 }));

  const size = one("size");
  return (
    <LabelsView
      lines={lines}
      shopName={shop.name}
      initial={{
        picks,
        size: isStickerSize(size) ? size : "50x30",
        price: one("price") !== "0",
        shop: one("shop") === "1",
        q: item ? (rows.find((r) => r.id === item)?.name ?? "") : "",
      }}
    />
  );
}

function LabelsSkeleton() {
  return (
    <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="space-y-4 sm:space-y-5">
      <div className="space-y-1.5">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-7 w-60" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_320px] lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-3 rounded-3xl bg-white p-3 ring-1 ring-black/[.06] sm:p-4">
          <Skeleton className="h-12 w-full rounded-2xl" />
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-[64px] w-full rounded-2xl" />
          ))}
        </div>
        <div className="space-y-3">
          <Skeleton className="h-[230px] w-full rounded-3xl" />
          <Skeleton className="h-[260px] w-full rounded-3xl" />
        </div>
      </div>
    </div>
  );
}
