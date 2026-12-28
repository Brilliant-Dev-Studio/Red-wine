"use server";

import { uploadPhoto } from "@/lib/media";
import { and, eq, inArray, ne } from "drizzle-orm";
import { refreshShop as refresh } from "@/lib/session";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { category, catalogItem, itemUnit, itemVariant, ITEM_KINDS, type ItemKind, type VariantOption } from "@/lib/db/schema";
import { MAX_OPTIONS, MAX_VARIANTS } from "@/lib/option-library";
import { recordPriceChanges, snapshotPrices } from "@/lib/price-history";
import { has, requireShop } from "@/lib/session";

export type ItemInput = {
  id?: string;
  kind: ItemKind;
  name: string;
  category: string;
  price: number;
  cost: number;
  wholesalePrice: number | null;
  unit: string;
  barcode: string;
  liveCode: string;
  expiresOn: string;
  stock: number | null;
  lowStockAt: number;
  durationMin: number | null;
  commissionPct: number | null;
  options: VariantOption[];
  variants: { id?: string; values: string[]; price: number | null; stock: number; barcode: string }[];
  /** Bigger units (ကတ် = 6, ဖာ = 24 of the base unit). */
  units: { id?: string; name: string; factor: number; price: number; barcode: string }[];
};

export type Field = "name" | "price" | "cost" | "stock" | "barcode" | "options" | "variants" | "units" | "commissionPct" | "durationMin" | "expiresOn";
export type SaveResult = { ok: true; id: string } | { ok: false; error: string; field?: Field };

const MAX_MONEY = 1_000_000_000;
const isInt = (n: unknown, min = 0, max = MAX_MONEY) => typeof n === "number" && Number.isInteger(n) && n >= min && n <= max;
const clean = (s: unknown, max = 120) => (typeof s === "string" ? s.trim().replace(/\s+/g, " ").slice(0, max) : "");

/** Create or update a product/service and its variants. */
export async function saveItem(input: ItemInput, photo?: File | null): Promise<SaveResult> {
  const { shop, actor } = await requireShop({ perm: "catalog" });
  // Staff who may not see buying costs can't change them: an edit keeps the old cost, a new item starts at 0.
  const canCost = has(actor, "viewCost");

  const kind = input.kind;
  if (!ITEM_KINDS.includes(kind)) return { ok: false, error: "အမျိုးအစား မှားနေပါတယ်။" };
  const name = clean(input.name);
  if (!name) return { ok: false, error: "နာမည် ထည့်ပါ။", field: "name" };
  if (!isInt(input.price)) return { ok: false, error: "ရောင်းဈေး မှန်အောင် ထည့်ပါ။", field: "price" };
  if (!isInt(input.cost)) return { ok: false, error: "ဝယ်ရင်းဈေး မှန်အောင် ထည့်ပါ။", field: "cost" };
  if (input.wholesalePrice !== null && !isInt(input.wholesalePrice)) return { ok: false, error: "လက်ကားဈေး မှန်အောင် ထည့်ပါ။" };
  const product = kind === "product";

  // Variant options and their combinations (products only).
  const options: VariantOption[] = product
    ? (input.options ?? [])
        .map((o) => ({ name: clean(o.name, 30), values: [...new Set((o.values ?? []).map((v) => clean(v, 30)).filter(Boolean))].slice(0, 60) }))
        .filter((o) => o.name && o.values.length)
        .slice(0, MAX_OPTIONS)
    : [];
  const variants = options.length ? (input.variants ?? []) : [];
  if (options.length) {
    if (!variants.length) return { ok: false, error: "Variant တစ်ခုခု ထည့်ပါ။", field: "variants" };
    if (variants.length > MAX_VARIANTS) return { ok: false, error: `Variant ${MAX_VARIANTS} ထက် မများရပါ။`, field: "variants" };
    const seen = new Set<string>();
    for (const v of variants) {
      const ok = v.values.length === options.length && v.values.every((x, i) => options[i].values.includes(x));
      if (!ok) return { ok: false, error: "Variant တွေ မကိုက်ညီပါ — ပြန်စစ်ပါ။", field: "variants" };
      const key = v.values.join("|");
      if (seen.has(key)) return { ok: false, error: `"${v.values.join(" / ")}" နှစ်ခါ ပါနေပါတယ်။`, field: "variants" };
      seen.add(key);
      if (!isInt(v.stock, 0, 10_000_000)) return { ok: false, error: `"${v.values.join(" / ")}" stock မှန်အောင် ထည့်ပါ။`, field: "variants" };
      if (v.price !== null && !isInt(v.price)) return { ok: false, error: `"${v.values.join(" / ")}" ဈေး မှန်အောင် ထည့်ပါ။`, field: "variants" };
    }
  }
  if (product && !options.length && !isInt(input.stock, 0, 10_000_000)) return { ok: false, error: "Stock အရေအတွက် ထည့်ပါ။", field: "stock" };
  if (!product && input.durationMin !== null && !isInt(input.durationMin, 1, 24 * 60)) return { ok: false, error: "ကြာချိန် မှန်အောင် ထည့်ပါ။", field: "durationMin" };
  if (!product && input.commissionPct !== null && !isInt(input.commissionPct, 0, 100)) return { ok: false, error: "Commission က 0–100% ဖြစ်ရပါမယ်။", field: "commissionPct" };
  const expiresOn = product && /^\d{4}-\d{2}-\d{2}$/.test(input.expiresOn ?? "") ? input.expiresOn : null;

  // Pack units (products only): unique names, not the base unit, factor ≥ 2.
  const baseUnit = clean(input.unit, 20) || "ခု";
  const units = product
    ? (input.units ?? []).map((u) => ({ id: u.id, name: clean(u.name, 20), factor: u.factor, price: u.price, barcode: clean(u.barcode, 64) }))
    : [];
  if (units.length > 6) return { ok: false, error: "ယူနစ်ကြီး ၆ ခုထက် မများရပါ။", field: "units" };
  const unitNames = new Set<string>([baseUnit]);
  for (const u of units) {
    if (!u.name) return { ok: false, error: "ယူနစ်ကြီးရဲ့ နာမည် ထည့်ပါ။", field: "units" };
    if (unitNames.has(u.name)) return { ok: false, error: `"${u.name}" ယူနစ် နှစ်ခါ ပါနေပါတယ်။`, field: "units" };
    unitNames.add(u.name);
    if (!isInt(u.factor, 2, 100_000)) return { ok: false, error: `"${u.name}" မှာ ${baseUnit} ဘယ်နှခု ပါလဲ (၂ နဲ့အထက်) ထည့်ပါ။`, field: "units" };
    if (!isInt(u.price)) return { ok: false, error: `"${u.name}" ရောင်းဈေး ထည့်ပါ။`, field: "units" };
  }

  // Barcodes must be unique in the shop (item, variant or pack unit).
  const barcode = product && !options.length ? clean(input.barcode, 64) : "";
  const codes = [barcode, ...variants.map((v) => clean(v.barcode, 64)), ...units.map((u) => u.barcode)].filter(Boolean);
  if (new Set(codes).size !== codes.length) return { ok: false, error: "Barcode တစ်ခုကို နှစ်နေရာ သုံးထားပါတယ်။", field: options.length ? "variants" : "barcode" };
  if (codes.length) {
    const self = input.id ?? "";
    const mine = and(eq(catalogItem.shopId, shop.id), ne(catalogItem.id, self));
    const [a, b, c] = await Promise.all([
      db.select({ name: catalogItem.name }).from(catalogItem).where(and(mine, inArray(catalogItem.barcode, codes))).limit(1),
      db.select({ name: catalogItem.name }).from(itemVariant).innerJoin(catalogItem, eq(itemVariant.itemId, catalogItem.id)).where(and(mine, inArray(itemVariant.barcode, codes))).limit(1),
      db.select({ name: catalogItem.name }).from(itemUnit).innerJoin(catalogItem, eq(itemUnit.itemId, catalogItem.id)).where(and(mine, inArray(itemUnit.barcode, codes))).limit(1),
    ]);
    const taken = a[0] ?? b[0] ?? c[0];
    if (taken) return { ok: false, error: `ဒီ barcode ကို "${taken.name}" မှာ သုံးထားပြီးပါပြီ။`, field: options.length ? "variants" : "barcode" };
  }

  const stock = !product ? null : options.length ? variants.reduce((t, v) => t + v.stock, 0) : (input.stock as number);
  let imageUrl: string | null | undefined;
  if (product && photo !== undefined) {
    try {
      imageUrl = photo === null ? null : await uploadPhoto(shop.ownerId, "products", photo);
    } catch (error) {
      console.error("Product photo failed", error instanceof Error ? error.name : "unknown");
      return { ok: false, error: "ကုန်ပစ္စည်းပုံ တင်မရပါ။ ပြန်စမ်းပေးပါ။" };
    }
  }
  const values = {
    ...(imageUrl !== undefined ? { imageUrl } : {}),
    kind,
    name,
    price: input.price,
    ...(canCost ? { cost: input.cost } : {}),
    wholesalePrice: product ? input.wholesalePrice : null,
    stock,
    lowStockAt: isInt(input.lowStockAt, 0, 1_000_000) ? input.lowStockAt : 5,
    unit: product ? baseUnit : "ကြိမ်",
    barcode: barcode || null,
    liveCode: product ? clean(input.liveCode, 20).toUpperCase() || null : null,
    expiresOn,
    options,
    durationMin: product ? null : input.durationMin,
    commissionPct: product ? null : input.commissionPct,
  };

  const id = await db.transaction(async (tx) => {
    let categoryId: string | null = null;
    const catName = clean(input.category, 40);
    if (catName) {
      await tx.insert(category).values({ shopId: shop.id, name: catName }).onConflictDoNothing();
      const [c] = await tx.select({ id: category.id }).from(category).where(and(eq(category.shopId, shop.id), eq(category.name, catName)));
      categoryId = c.id;
    }

    let itemId = input.id;
    // Prices before the edit, for the price history.
    const before = itemId ? await snapshotPrices(tx, [itemId]) : null;
    if (itemId) {
      const [row] = await tx
        .update(catalogItem)
        .set({ ...values, categoryId })
        .where(and(eq(catalogItem.id, itemId), eq(catalogItem.shopId, shop.id)))
        .returning({ id: catalogItem.id });
      if (!row) return null;
    } else {
      const [row] = await tx.insert(catalogItem).values({ cost: 0, ...values, categoryId, shopId: shop.id }).returning({ id: catalogItem.id });
      itemId = row.id;
    }

    // Variants: keep ids that still exist (sales point at them), add new, drop removed.
    const existing = await tx.select({ id: itemVariant.id }).from(itemVariant).where(eq(itemVariant.itemId, itemId));
    const keep = new Set(variants.map((v) => v.id).filter((x): x is string => !!x && existing.some((e) => e.id === x)));
    const drop = existing.filter((e) => !keep.has(e.id)).map((e) => e.id);
    if (drop.length) await tx.delete(itemVariant).where(inArray(itemVariant.id, drop));
    for (const [sort, v] of variants.entries()) {
      const row = { values: v.values, price: v.price, stock: v.stock, barcode: clean(v.barcode, 64) || null, sort };
      if (v.id && keep.has(v.id)) await tx.update(itemVariant).set(row).where(eq(itemVariant.id, v.id));
      else await tx.insert(itemVariant).values({ ...row, itemId, shopId: shop.id });
    }
    // Pack units: same keep / update / insert / drop as variants.
    const oldUnits = await tx.select({ id: itemUnit.id }).from(itemUnit).where(eq(itemUnit.itemId, itemId));
    const keepUnits = new Set(units.map((u) => u.id).filter((x): x is string => !!x && oldUnits.some((o) => o.id === x)));
    const dropUnits = oldUnits.filter((o) => !keepUnits.has(o.id)).map((o) => o.id);
    if (dropUnits.length) await tx.delete(itemUnit).where(inArray(itemUnit.id, dropUnits));
    for (const [sort, u] of units.entries()) {
      const row = { name: u.name, factor: u.factor, price: u.price, barcode: u.barcode || null, sort };
      if (u.id && keepUnits.has(u.id)) await tx.update(itemUnit).set(row).where(eq(itemUnit.id, u.id));
      else await tx.insert(itemUnit).values({ ...row, itemId, shopId: shop.id });
    }
    if (before) await recordPriceChanges(tx, shop.id, before, await snapshotPrices(tx, [itemId]), actor.name);
    return itemId;
  });

  if (!id) return { ok: false, error: "ဒီပစ္စည်းကို ရှာမတွေ့တော့ပါ။" };
  refresh();
  return { ok: true, id };
}

/** Delete an item. From its detail page pass `redirectTo` (the list) so we don't refresh a page that's gone. */
export async function deleteItem(id: string, redirectTo?: "/app/products" | "/app/services"): Promise<{ ok: boolean }> {
  const { shop } = await requireShop({ perm: "catalog" });
  const rows = await db.delete(catalogItem).where(and(eq(catalogItem.id, id), eq(catalogItem.shopId, shop.id))).returning({ id: catalogItem.id });
  if (redirectTo === "/app/products" || redirectTo === "/app/services") redirect(redirectTo);
  refresh();
  return { ok: rows.length > 0 };
}
