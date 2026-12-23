import { and, asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { catalogItem, itemVariant } from "@/lib/db/schema";
import type { Choice } from "@/lib/operations";
export async function products(shopId: string) {
  const rows = await db
    .select({
      item: {
        id: catalogItem.id,
        name: catalogItem.name,
        unit: catalogItem.unit,
        barcode: catalogItem.barcode,
        stock: catalogItem.stock,
        price: catalogItem.price,
      },
      variant: itemVariant,
    })
    .from(catalogItem)
    .leftJoin(itemVariant, and(eq(itemVariant.itemId, catalogItem.id), eq(itemVariant.shopId, shopId)))
    .where(and(eq(catalogItem.shopId, shopId), eq(catalogItem.kind, "product")))
    .orderBy(asc(catalogItem.name));
  return rows.map(
    ({ item, variant }): Choice => ({
      itemId: item.id,
      variantId: variant?.id ?? null,
      name: item.name + (variant ? " · " + variant.values.join(" / ") : ""),
      unit: item.unit,
      barcode: variant?.barcode ?? item.barcode,
      stock: variant?.stock ?? item.stock ?? 0,
      price: variant?.price ?? item.price,
    })
  );
}
