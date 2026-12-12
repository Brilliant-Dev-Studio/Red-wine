import type { Metadata } from "next";
import { and, eq, isNotNull } from "drizzle-orm";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { db } from "@/lib/db";
import { catalogItem, itemUnit, itemVariant } from "@/lib/db/schema";
import { getStock } from "@/lib/inventory-data";
import { has, requireShop } from "@/lib/session";
import { familyOf } from "@/lib/transfers-data";
import { SendForm, type Code } from "./send-form";

export const metadata: Metadata = { title: "ပစ္စည်း ပို့မယ် — EasyPOS" };

export default function NewTransferPage({ searchParams }: PageProps<"/app/transfers/new">) {
  return (
    <Suspense fallback={<NewSkeleton />}>
      <NewTransfer searchParams={searchParams} />
    </Suspense>
  );
}

async function NewTransfer({ searchParams }: { searchParams: PageProps<"/app/transfers/new">["searchParams"] }) {
  const [{ shop, actor }, sp] = await Promise.all([requireShop({ perm: "inventory" }), searchParams]);
  const family = await familyOf(shop);
  const targets = family.filter((s) => s.id !== shop.id && !s.suspended);
  if (!targets.length) redirect("/app/transfers");

  const [rows, codes] = await Promise.all([getStock(shop.id), barcodes(shop.id)]);
  const to = typeof sp.to === "string" && targets.some((t) => t.id === sp.to) ? sp.to : targets.length === 1 ? targets[0].id : null;

  return (
    <SendForm
      from={shop.name}
      targets={targets.map((t) => ({ id: t.id, name: t.name, main: t.main }))}
      initialTo={to}
      rows={rows.map((r) => ({ key: r.key, itemId: r.itemId, variantId: r.variantId, name: r.name, variant: r.variant, category: r.category, unit: r.unit, units: r.units.map((u) => ({ name: u.name, factor: u.factor })), stock: r.stock, cost: r.cost, imageUrl: r.imageUrl }))}
      codes={codes}
      showCost={has(actor, "viewCost")}
    />
  );
}

/** Barcode → stock line (and pack size), so a scanner can add items. */
async function barcodes(shopId: string): Promise<Code[]> {
  const [items, variants, units] = await Promise.all([
    db.select({ id: catalogItem.id, code: catalogItem.barcode }).from(catalogItem).where(and(eq(catalogItem.shopId, shopId), eq(catalogItem.kind, "product"), isNotNull(catalogItem.barcode))),
    db.select({ id: itemVariant.id, code: itemVariant.barcode }).from(itemVariant).where(and(eq(itemVariant.shopId, shopId), isNotNull(itemVariant.barcode))),
    db.select({ itemId: itemUnit.itemId, code: itemUnit.barcode, factor: itemUnit.factor }).from(itemUnit).where(and(eq(itemUnit.shopId, shopId), isNotNull(itemUnit.barcode))),
  ]);
  return [
    ...items.map((i): Code => [i.code!, `i:${i.id}`, 1]),
    ...variants.map((v): Code => [v.code!, `v:${v.id}`, 1]),
    ...units.map((u): Code => [u.code!, `i:${u.itemId}`, u.factor]),
  ].filter(([c]) => c);
}

function NewSkeleton() {
  return (
    <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="space-y-4">
      <Skeleton className="h-12 w-60 rounded-xl" />
      <Skeleton className="h-[92px] w-full rounded-3xl" />
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Skeleton className="h-[520px] rounded-3xl" />
        <Skeleton className="h-[420px] rounded-3xl" />
      </div>
    </div>
  );
}
