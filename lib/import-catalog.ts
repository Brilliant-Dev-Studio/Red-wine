import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import type { Money } from "./currency";
import { db } from "./db";
import { catalogItem, category, stockMove, type ItemKind } from "./db/schema";
import type { ImportRow, ImportSummary } from "./import-types";
import { recordPriceChanges, snapshotPrices } from "./price-history";
import { mapColumns, readNumber, type Sheet } from "./sheet-read";

/*
 * Products / services from a spreadsheet. A row matches an existing item by
 * barcode, else by name (same kind); matched items are updated with the cells
 * that are filled in (blank = keep), the rest are added. Items with variants
 * keep their per-variant stock; rows naming a variant are skipped (edit those
 * in the app). Stock changes are logged as a stock count, price changes go to
 * the price history, as if made by hand.
 */

type F = "name" | "category" | "unit" | "barcode" | "liveCode" | "stock" | "cost" | "price" | "wholesale" | "lowStockAt" | "duration" | "commission" | "variant";

// Accepted headers per field: the template's, the CSV export's, and plain English.
const ALIASES: Record<F, string[]> = {
  name: ["နာမည်", "အမည်", "ပစ္စည်းအမည်", "ဝန်ဆောင်မှု", "name", "product", "item"],
  category: ["အုပ်စု", "အမျိုးအစား", "category", "group"],
  unit: ["ယူနစ်", "unit"],
  barcode: ["barcode", "ဘားကုဒ်", "sku"],
  liveCode: ["live code", "livecode", "code"],
  stock: ["လက်ကျန်", "stock", "qty", "quantity"],
  cost: ["ဝယ်ဈေး", "ဝယ်ရင်း", "ဝယ်ရင်းဈေး", "cost"],
  price: ["ရောင်းဈေး", "ဈေး", "price", "sell price"],
  wholesale: ["လက်ကားဈေး", "wholesale"],
  lowStockAt: ["သတိပေး လက်ကျန်", "low stock", "lowstock"],
  duration: ["ကြာချိန်", "ကြာချိန် (မိနစ်)", "duration", "minutes"],
  commission: ["commission", "commission %", "ကော်မရှင်"],
  variant: ["variant", "size / အရောင်"],
};

const MAX_MONEY = 1_000_000_000;
const clean = (s: string | undefined, max = 120) => (s ?? "").trim().replace(/\s+/g, " ").slice(0, max);
const key = (s: string) => s.toLowerCase();

type Existing = { id: string; name: string; barcode: string | null; price: number; cost: number; wholesalePrice: number | null; stock: number | null; unit: string; categoryId: string | null; liveCode: string | null; lowStockAt: number; durationMin: number | null; commissionPct: number | null; hasVariants: boolean };
type Patch = Partial<{ name: string; price: number; cost: number; wholesalePrice: number | null; stock: number; unit: string; barcode: string; liveCode: string; lowStockAt: number; durationMin: number; commissionPct: number; category: string }>;
type Plan = { line: number; name: string; match: Existing | null; patch: Patch };

export async function importCatalog(opts: { shopId: string; kind: ItemKind; sheet: Sheet; money: Money; canCost: boolean; update: boolean; commit: boolean; by: string }): Promise<ImportSummary> {
  const { shopId, kind, sheet, money, canCost } = opts;
  const product = kind === "product";
  const col = mapColumns(sheet.head, ALIASES);
  const known = new Set(Object.values(col));
  const unknownColumns = sheet.head.filter((h, i) => h && h !== "#" && !known.has(i));
  const problems: { line: number; msg: string }[] = [];
  if (col.name === undefined) return { add: 0, update: 0, skip: 0, problems: [{ line: 1, msg: "“နာမည်” ကော်လံ မတွေ့ပါ။ Template ရဲ့ ခေါင်းစဉ် အတိုင်း ထားပါ။" }], sample: [], unknownColumns };

  const existing: Existing[] = (
    await db
      .select({
        id: catalogItem.id,
        name: catalogItem.name,
        barcode: catalogItem.barcode,
        price: catalogItem.price,
        cost: catalogItem.cost,
        wholesalePrice: catalogItem.wholesalePrice,
        stock: catalogItem.stock,
        unit: catalogItem.unit,
        categoryId: catalogItem.categoryId,
        liveCode: catalogItem.liveCode,
        lowStockAt: catalogItem.lowStockAt,
        durationMin: catalogItem.durationMin,
        commissionPct: catalogItem.commissionPct,
        options: catalogItem.options,
      })
      .from(catalogItem)
      .where(and(eq(catalogItem.shopId, shopId), eq(catalogItem.kind, kind)))
  ).map(({ options, ...r }) => ({ ...r, hasVariants: options.length > 0 }));
  const cats = await db.select({ id: category.id, name: category.name }).from(category).where(eq(category.shopId, shopId));
  const catName = new Map(cats.map((c) => [c.id, c.name]));
  const byName = new Map(existing.map((e) => [key(e.name), e]));
  const byBarcode = new Map(existing.filter((e) => e.barcode).map((e) => [e.barcode!, e]));

  const seen = new Set<string>();
  const plans: Plan[] = [];
  const skipped: ImportRow[] = [];

  for (const { line, cells } of sheet.rows) {
    const cell = (f: F) => (col[f] === undefined ? "" : (cells[col[f]!] ?? ""));
    const name = clean(cell("name"));
    if (!name) {
      problems.push({ line, msg: "နာမည် မပါပါ။" });
      continue;
    }
    if (product && clean(cell("variant"))) {
      skipped.push({ line, name, action: "skip", detail: "Size/အရောင် (variant) တစ်ခုချင်း — app ထဲမှာ ပြင်ပါ" });
      continue;
    }
    const barcode = product ? clean(cell("barcode"), 64) : "";
    const dupKey = barcode ? `b:${barcode}` : `n:${key(name)}`;
    if (seen.has(dupKey)) {
      problems.push({ line, msg: `“${name}” ဖိုင်ထဲမှာ ထပ်နေပါတယ်။` });
      continue;
    }
    seen.add(dupKey);

    // Numbers: blank = not given; anything unreadable is a problem for this row.
    const bad: string[] = [];
    const num = (f: F, label: string, { money: isMoney = false, max = MAX_MONEY, int = true } = {}) => {
      const v = readNumber(cell(f));
      if (v === null) return undefined;
      const n = isMoney ? Math.round(v * money.scale) : v;
      if (Number.isNaN(n) || n < 0 || n > max || (int && !isMoney && !Number.isInteger(n))) {
        bad.push(label);
        return undefined;
      }
      return n;
    };
    const price = num("price", "ရောင်းဈေး", { money: true });
    const cost = canCost ? num("cost", "ဝယ်ဈေး", { money: true }) : undefined;
    const wholesale = product ? num("wholesale", "လက်ကားဈေး", { money: true }) : undefined;
    const stock = product ? num("stock", "လက်ကျန်", { max: 10_000_000 }) : undefined;
    const lowStockAt = product ? num("lowStockAt", "သတိပေး လက်ကျန်", { max: 1_000_000 }) : undefined;
    const duration = product ? undefined : num("duration", "ကြာချိန်", { max: 24 * 60 });
    const commission = product ? undefined : num("commission", "Commission", { max: 100 });
    if (bad.length) {
      problems.push({ line, msg: `${name}: ${bad.join("၊ ")} ဂဏန်း မှန်အောင် ထည့်ပါ။` });
      continue;
    }

    const match = (barcode && byBarcode.get(barcode)) || byName.get(key(name)) || null;
    if (barcode && match && byBarcode.get(barcode) && byBarcode.get(barcode) !== match) {
      problems.push({ line, msg: `${name}: barcode ${barcode} က တခြား ပစ္စည်းမှာ ရှိပြီးသားပါ။` });
      continue;
    }
    if (match && !opts.update) {
      skipped.push({ line, name, action: "skip", detail: "ရှိပြီးသား (update မလုပ်ဘူး ရွေးထား)" });
      continue;
    }
    if (!match && price === undefined) {
      problems.push({ line, msg: `${name}: ပစ္စည်းအသစ်မို့ ရောင်းဈေး လိုပါတယ်။` });
      continue;
    }

    const patch: Patch = {};
    const category = clean(cell("category"), 40);
    const unit = product ? clean(cell("unit"), 20) : "";
    const liveCode = product ? clean(cell("liveCode"), 20).toUpperCase() : "";
    if (match) {
      if (match.name !== name) patch.name = name; // matched by barcode, renamed in the file
      if (price !== undefined && price !== match.price) patch.price = price;
      if (cost !== undefined && cost !== match.cost) patch.cost = cost;
      if (wholesale !== undefined && wholesale !== match.wholesalePrice) patch.wholesalePrice = wholesale;
      if (stock !== undefined && !match.hasVariants && stock !== match.stock) patch.stock = stock;
      if (lowStockAt !== undefined && lowStockAt !== match.lowStockAt) patch.lowStockAt = lowStockAt;
      if (unit && unit !== match.unit) patch.unit = unit;
      if (barcode && barcode !== match.barcode) patch.barcode = barcode;
      if (liveCode && liveCode !== match.liveCode) patch.liveCode = liveCode;
      if (duration !== undefined && duration !== match.durationMin) patch.durationMin = duration;
      if (commission !== undefined && commission !== match.commissionPct) patch.commissionPct = commission;
      if (category && category !== (match.categoryId ? catName.get(match.categoryId) : "")) patch.category = category;
      if (!Object.keys(patch).length) {
        skipped.push({ line, name, action: "skip", detail: "အပြောင်းအလဲ မရှိ" });
        continue;
      }
    } else {
      Object.assign(patch, { name, price: price! });
      if (cost !== undefined) patch.cost = cost;
      if (wholesale !== undefined) patch.wholesalePrice = wholesale;
      if (stock !== undefined) patch.stock = stock;
      if (lowStockAt !== undefined) patch.lowStockAt = lowStockAt;
      if (unit) patch.unit = unit;
      if (barcode) patch.barcode = barcode;
      if (liveCode) patch.liveCode = liveCode;
      if (duration !== undefined) patch.durationMin = duration;
      if (commission !== undefined) patch.commissionPct = commission;
      if (category) patch.category = category;
    }
    plans.push({ line, name, match, patch });
  }

  const describe = (p: Plan): string => {
    const bits: string[] = [];
    const m = p.match;
    if (p.patch.price !== undefined) bits.push(`ဈေး ${m ? `${money.fmt(m.price)} → ` : ""}${money.fmt(p.patch.price)}`);
    if (p.patch.cost !== undefined) bits.push(`ဝယ်ဈေး ${money.fmt(p.patch.cost)}`);
    if (p.patch.stock !== undefined) bits.push(`လက်ကျန် ${m && m.stock !== null ? `${m.stock} → ` : ""}${p.patch.stock}`);
    if (p.patch.category) bits.push(`အုပ်စု ${p.patch.category}`);
    if (p.patch.name && m) bits.push(`နာမည်ပြောင်း`);
    const rest = Object.keys(p.patch).filter((k) => !["price", "cost", "stock", "category", "name"].includes(k)).length;
    if (rest) bits.push(`တခြား ${rest} ခု`);
    return bits.join(" · ");
  };
  const adds = plans.filter((p) => !p.match);
  const updates = plans.filter((p) => p.match);
  const summary: ImportSummary = {
    add: adds.length,
    update: updates.length,
    skip: skipped.length,
    problems,
    sample: [...plans.map((p): ImportRow => ({ line: p.line, name: p.name, action: p.match ? "update" : "add", detail: describe(p) })), ...skipped]
      .sort((a, b) => a.line - b.line)
      .slice(0, 60),
    unknownColumns,
  };
  if (!opts.commit || !plans.length) return summary;

  await db.transaction(async (tx) => {
    // Categories named in the file, created when missing.
    const wanted = [...new Set(plans.map((p) => p.patch.category).filter((c): c is string => !!c))];
    if (wanted.length) await tx.insert(category).values(wanted.map((name) => ({ shopId, name }))).onConflictDoNothing();
    const catRows = wanted.length ? await tx.select({ id: category.id, name: category.name }).from(category).where(and(eq(category.shopId, shopId), inArray(category.name, wanted))) : [];
    const catId = new Map(catRows.map((c) => [c.name, c.id]));
    const fields = (p: Patch) => {
      const { category: c, ...rest } = p;
      return { ...rest, ...(c ? { categoryId: catId.get(c) ?? null } : {}) };
    };

    for (let i = 0; i < adds.length; i += 300) {
      await tx.insert(catalogItem).values(
        adds.slice(i, i + 300).map((p) => ({
          shopId,
          kind,
          ...fields(p.patch),
          name: p.patch.name!,
          price: p.patch.price!,
          cost: p.patch.cost ?? 0,
          stock: product ? (p.patch.stock ?? 0) : null,
          unit: product ? (p.patch.unit ?? "ခု") : "ကြိမ်",
        })),
      );
    }

    if (updates.length) {
      const ids = updates.map((p) => p.match!.id);
      const before = await snapshotPrices(tx, ids);
      for (const p of updates) {
        await tx.update(catalogItem).set(fields(p.patch)).where(and(eq(catalogItem.id, p.match!.id), eq(catalogItem.shopId, shopId)));
        if (p.patch.stock !== undefined) {
          await tx.insert(stockMove).values({
            shopId,
            itemId: p.match!.id,
            change: p.patch.stock - (p.match!.stock ?? 0),
            after: p.patch.stock,
            reason: "count",
            note: `Excel import (${opts.by})`,
          });
        }
      }
      await recordPriceChanges(tx, shopId, before, await snapshotPrices(tx, ids), opts.by);
    }
  });
  return summary;
}
