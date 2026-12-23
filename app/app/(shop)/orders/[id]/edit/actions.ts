"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireShop } from "@/lib/session";
import { type Edit, updateOrder } from "@/lib/order-edit";
import { OperationError } from "@/lib/operations-store";

export async function saveOrder(id: string, edit: Edit) {
  const { shop, actor } = await requireShop();
  try {
    await updateOrder(shop.id, actor, id, edit);
  } catch (e) {
    if (e instanceof OperationError) return e.message;
    console.error("Order edit failed", e);
    return "အော်ဒါ မသိမ်းနိုင်ပါ။ ပြန်စမ်းပါ။";
  }
  revalidatePath("/app", "layout");
  redirect(`/app/orders/${id}`);
}
