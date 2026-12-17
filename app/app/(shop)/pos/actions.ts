"use server";

import { refresh } from "next/cache";
import { recordSale, type CheckoutInput } from "@/lib/checkout";
import { requireShop } from "@/lib/session";

export type { CartLine, CheckoutInput, CheckoutResult, SaleFx } from "@/lib/checkout";

export async function checkout(input: CheckoutInput) {
  const result = await recordSale(await requireShop(), input);
  if (result.ok && (input.ticketId || input.pendingId)) refresh();
  return result;
}
