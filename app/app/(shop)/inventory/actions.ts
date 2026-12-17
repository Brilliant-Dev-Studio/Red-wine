"use server";

import { refresh } from "next/cache";
import { requireShop } from "@/lib/session";
import { adjustStockForShop, type AdjustInput } from "@/lib/adjust-stock";
export type { AdjustInput, AdjustResult } from "@/lib/adjust-stock";

export async function adjustStock(input: AdjustInput) {
  const { shop, actor } = await requireShop({ perm: "inventory" });
  const result = await adjustStockForShop(shop, actor, input);
  if (result.ok) refresh();
  return result;
}
