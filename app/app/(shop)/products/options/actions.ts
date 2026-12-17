"use server";

import { and, eq, inArray, ne } from "drizzle-orm";
import { refreshShop as refresh } from "@/lib/session";
import { db } from "@/lib/db";
import { category, optionSet } from "@/lib/db/schema";
import { requireShop } from "@/lib/session";

export type OptionSetInput = { id?: string; name: string; option: string; values: string[]; categoryIds: string[] };
export type OptionSetResult = { ok: true } | { ok: false; error: string; field?: "name" | "option" | "values" };

const clean = (s: unknown, max: number) => (typeof s === "string" ? s.trim().replace(/\s+/g, " ").slice(0, max) : "");
const MAX_VALUES = 60;

export async function saveOptionSet(input: OptionSetInput): Promise<OptionSetResult> {
  const { shop } = await requireShop({ perm: "catalog" });
  const name = clean(input.name, 40);
  const option = clean(input.option, 30);
  const values = [...new Set((Array.isArray(input.values) ? input.values : []).map((v) => clean(v, 30)).filter(Boolean))];
  if (!name) return { ok: false, error: "စာရင်း နာမည် ထည့်ပါ။", field: "name" };
  if (!option) return { ok: false, error: "Option နာမည် ထည့်ပါ (ဥပမာ Size)။", field: "option" };
  if (!values.length) return { ok: false, error: "တန်ဖိုး အနည်းဆုံး တစ်ခု ထည့်ပါ။", field: "values" };
  if (values.length > MAX_VALUES) return { ok: false, error: `တန်ဖိုး ${MAX_VALUES} ခုထက် မများရပါ။`, field: "values" };

  // Keep only this shop's categories.
  const wanted = [...new Set(Array.isArray(input.categoryIds) ? input.categoryIds.filter((x) => typeof x === "string") : [])].slice(0, 200);
  const owned = wanted.length
    ? (await db.select({ id: category.id }).from(category).where(and(eq(category.shopId, shop.id), inArray(category.id, wanted)))).map((c) => c.id)
    : [];
  const categoryIds = wanted.filter((id) => owned.includes(id));

  const [clash] = await db
    .select({ id: optionSet.id })
    .from(optionSet)
    .where(and(eq(optionSet.shopId, shop.id), eq(optionSet.name, name), input.id ? ne(optionSet.id, input.id) : undefined))
    .limit(1);
  if (clash) return { ok: false, error: `“${name}” ဆိုတဲ့ စာရင်း ရှိပြီးသားပါ။`, field: "name" };

  if (input.id) {
    const done = await db
      .update(optionSet)
      .set({ name, option, values, categoryIds })
      .where(and(eq(optionSet.id, input.id), eq(optionSet.shopId, shop.id)))
      .returning({ id: optionSet.id });
    if (!done.length) return { ok: false, error: "စာရင်း မတွေ့တော့ပါ။" };
  } else {
    await db.insert(optionSet).values({ shopId: shop.id, name, option, values, categoryIds });
  }
  refresh();
  return { ok: true };
}

/** Removing a list never touches items: each item keeps its own copy of the values. */
export async function deleteOptionSet(id: string) {
  const { shop } = await requireShop({ perm: "catalog" });
  await db.delete(optionSet).where(and(eq(optionSet.id, id), eq(optionSet.shopId, shop.id)));
  refresh();
}

/** Starter lists, one tap each. */
export async function addStarterSet(key: string): Promise<OptionSetResult> {
  const s = STARTERS[key];
  if (!s) return { ok: false, error: "မရှိပါ။" };
  return saveOptionSet({ ...s, categoryIds: [] });
}

const STARTERS: Record<string, { name: string; option: string; values: string[] }> = {
  shirt: { name: "အင်္ကျီ size", option: "Size", values: ["S", "M", "L", "XL", "XXL"] },
  pants: { name: "ဘောင်းဘီ size", option: "Size", values: ["28", "29", "30", "31", "32", "33", "34", "36"] },
  shoes: { name: "ဖိနပ် size", option: "Size", values: ["36", "37", "38", "39", "40", "41", "42", "43", "44"] },
  color: { name: "အရောင်", option: "အရောင်", values: ["အဖြူ", "အမည်း", "အနီ", "အပြာ", "အစိမ်း", "အဝါ", "ပန်းရောင်", "ခရမ်း", "မီးခိုး", "အညို"] },
};
