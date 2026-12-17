"use server";

import { and, eq, ne, sql } from "drizzle-orm";
import { refreshShop as refresh } from "@/lib/session";
import { db } from "@/lib/db";
import { category, optionSet } from "@/lib/db/schema";
import { requireShop } from "@/lib/session";

export type CategoryResult = { ok: true; id: string } | { ok: false; error: string };

const clean = (s: unknown) => (typeof s === "string" ? s.trim().replace(/\s+/g, " ").slice(0, 40) : "");

/** Add a category, or rename one (id given). Names are unique per shop. */
export async function saveCategory(input: { id: string | null; name: string }): Promise<CategoryResult> {
  const { shop } = await requireShop({ perm: "catalog" });
  const name = clean(input.name);
  if (!name) return { ok: false, error: "အုပ်စု နာမည် ထည့်ပါ။" };
  const [clash] = await db
    .select({ id: category.id })
    .from(category)
    .where(and(eq(category.shopId, shop.id), sql`lower(${category.name}) = lower(${name})`, input.id ? ne(category.id, input.id) : undefined));
  if (clash) return { ok: false, error: `“${name}” အုပ်စု ရှိပြီးသားပါ။` };

  if (input.id) {
    const [row] = await db
      .update(category)
      .set({ name })
      .where(and(eq(category.id, input.id), eq(category.shopId, shop.id)))
      .returning({ id: category.id });
    if (!row) return { ok: false, error: "ဒီအုပ်စုကို ရှာမတွေ့ပါ။" };
    refresh();
    return { ok: true, id: row.id };
  }
  const [row] = await db.insert(category).values({ shopId: shop.id, name }).returning({ id: category.id });
  refresh();
  return { ok: true, id: row.id };
}

/** Delete a category. Its items stay, without a category; option lists stop filling in for it. */
export async function deleteCategory(id: string): Promise<CategoryResult> {
  const { shop } = await requireShop({ perm: "catalog" });
  const [row] = await db
    .delete(category)
    .where(and(eq(category.id, id), eq(category.shopId, shop.id)))
    .returning({ id: category.id });
  if (!row) return { ok: false, error: "ဒီအုပ်စုကို ရှာမတွေ့ပါ။" };
  await db
    .update(optionSet)
    .set({ categoryIds: sql`coalesce((select jsonb_agg(x) from jsonb_array_elements(${optionSet.categoryIds}) x where x <> to_jsonb(${id}::text)), '[]'::jsonb)` })
    .where(and(eq(optionSet.shopId, shop.id), sql`${optionSet.categoryIds} @> ${JSON.stringify([id])}::jsonb`));
  refresh();
  return { ok: true, id };
}
