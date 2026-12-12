"use server";

import { randomInt } from "node:crypto";
import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { refresh } from "next/cache";
import { db } from "@/lib/db";
import { catalogItem, itemUnit, itemVariant } from "@/lib/db/schema";
import { requireShop } from "@/lib/session";

/** EAN-13 check digit for 12 digits. */
function check(d12: string) {
  const sum = [...d12].reduce((t, c, i) => t + Number(c) * (i % 2 ? 3 : 1), 0);
  return String((10 - (sum % 10)) % 10);
}

/**
 * Give in-store barcodes to the chosen lines that have none, so their labels
 * scan at the till. Codes are EAN-13 starting with "2" (the range GS1 keeps
 * for in-store use, never on factory packaging) and unique in the shop.
 * `keys` are label keys: "itemId:" (the item), "itemId:v<variantId>", "itemId:u<unitId>".
 */
export async function generateBarcodes(keys: string[]): Promise<{ ok: true; made: number } | { ok: false; error: string }> {
  const { shop } = await requireShop({ perm: "catalog" });
  const picks = [...new Set(keys)].slice(0, 300).map((k) => {
    const [itemId, sub = ""] = k.split(":");
    return { itemId, kind: sub[0] === "v" ? "v" : sub[0] === "u" ? "u" : "i", id: sub.slice(1) };
  });
  if (!picks.length) return { ok: true, made: 0 };
  const itemIds = [...new Set(picks.map((p) => p.itemId))];

  const made = await db.transaction(async (tx) => {
    const [items, variants, units] = await Promise.all([
      tx.select({ id: catalogItem.id, barcode: catalogItem.barcode }).from(catalogItem).where(and(eq(catalogItem.shopId, shop.id), inArray(catalogItem.id, itemIds))),
      tx.select({ id: itemVariant.id, itemId: itemVariant.itemId, barcode: itemVariant.barcode }).from(itemVariant).where(inArray(itemVariant.itemId, itemIds)),
      tx.select({ id: itemUnit.id, itemId: itemUnit.itemId, barcode: itemUnit.barcode }).from(itemUnit).where(inArray(itemUnit.itemId, itemIds)),
    ]);
    // Every code already used in this shop, so a new one never clashes.
    const [a, b, c] = await Promise.all([
      tx.select({ code: catalogItem.barcode }).from(catalogItem).where(and(eq(catalogItem.shopId, shop.id), isNotNull(catalogItem.barcode))),
      tx.select({ code: itemVariant.barcode }).from(itemVariant).where(and(eq(itemVariant.shopId, shop.id), isNotNull(itemVariant.barcode))),
      tx.select({ code: itemUnit.barcode }).from(itemUnit).where(and(eq(itemUnit.shopId, shop.id), isNotNull(itemUnit.barcode))),
    ]);
    const used = new Set([...a, ...b, ...c].map((r) => r.code));
    const fresh = () => {
      for (;;) {
        const d12 = "2" + String(randomInt(0, 10 ** 11)).padStart(11, "0");
        const code = d12 + check(d12);
        if (!used.has(code)) return used.add(code), code;
      }
    };

    let n = 0;
    for (const p of picks) {
      if (!items.some((i) => i.id === p.itemId)) continue;
      if (p.kind === "i") {
        const it = items.find((i) => i.id === p.itemId)!;
        if (it.barcode?.trim()) continue;
        await tx.update(catalogItem).set({ barcode: fresh() }).where(eq(catalogItem.id, it.id));
      } else if (p.kind === "v") {
        const v = variants.find((x) => x.id === p.id && x.itemId === p.itemId);
        if (!v || v.barcode?.trim()) continue;
        await tx.update(itemVariant).set({ barcode: fresh() }).where(eq(itemVariant.id, v.id));
      } else {
        const u = units.find((x) => x.id === p.id && x.itemId === p.itemId);
        if (!u || u.barcode?.trim()) continue;
        await tx.update(itemUnit).set({ barcode: fresh() }).where(eq(itemUnit.id, u.id));
      }
      n++;
    }
    return n;
  });
  refresh();
  return { ok: true, made };
}

/** Set (scan / type) the barcode of one label line. Empty or "auto" → a fresh in-store code. */
export async function setBarcode(key: string, raw: string): Promise<{ ok: true; code: string } | { ok: false; error: string }> {
  const { shop } = await requireShop({ perm: "catalog" });
  const code = raw.replace(/[၀-၉]/g, (d) => String(d.charCodeAt(0) - 0x1040)).trim();
  if (!code) {
    const res = await generateBarcodes([key]);
    if (!res.ok) return res;
    if (!res.made) return { ok: false, error: "ဒီပစ္စည်းမှာ barcode ရှိပြီးသားပါ။" };
    const got = await codeOf(shop.id, key);
    return got ? { ok: true, code: got } : { ok: false, error: "ပစ္စည်းကို ရှာမတွေ့ပါ။" };
  }
  if (code.length > 40 || !/^[\x21-\x7e]+$/.test(code)) return { ok: false, error: "Barcode မှာ အင်္ဂလိပ် စာလုံး / ဂဏန်း ပဲ ထည့်ပါ (၄၀ လုံးထိ)။" };

  const [itemId, sub = ""] = key.split(":");
  const kind = sub[0] === "v" ? "v" : sub[0] === "u" ? "u" : "i";
  const id = sub.slice(1);
  const [item] = await db.select({ id: catalogItem.id }).from(catalogItem).where(and(eq(catalogItem.id, itemId), eq(catalogItem.shopId, shop.id)));
  if (!item) return { ok: false, error: "ပစ္စည်းကို ရှာမတွေ့ပါ။" };

  const [a, b, c] = await Promise.all([
    db.select({ id: catalogItem.id, name: catalogItem.name }).from(catalogItem).where(and(eq(catalogItem.shopId, shop.id), eq(catalogItem.barcode, code))),
    db.select({ id: itemVariant.id, itemId: itemVariant.itemId }).from(itemVariant).where(and(eq(itemVariant.shopId, shop.id), eq(itemVariant.barcode, code))),
    db.select({ id: itemUnit.id, itemId: itemUnit.itemId }).from(itemUnit).where(and(eq(itemUnit.shopId, shop.id), eq(itemUnit.barcode, code))),
  ]);
  const self = (k: "i" | "v" | "u", rowId: string) => k === kind && (kind === "i" ? rowId === itemId : rowId === id);
  const clash = a.find((r) => !self("i", r.id)) ?? b.find((r) => !self("v", r.id)) ?? c.find((r) => !self("u", r.id));
  if (clash) return { ok: false, error: "ဒီ barcode ကို တခြား ပစ္စည်းမှာ သုံးပြီးသားပါ။" };

  const done =
    kind === "i"
      ? await db.update(catalogItem).set({ barcode: code }).where(eq(catalogItem.id, itemId)).returning({ id: catalogItem.id })
      : kind === "v"
        ? await db.update(itemVariant).set({ barcode: code }).where(and(eq(itemVariant.id, id), eq(itemVariant.itemId, itemId))).returning({ id: itemVariant.id })
        : await db.update(itemUnit).set({ barcode: code }).where(and(eq(itemUnit.id, id), eq(itemUnit.itemId, itemId))).returning({ id: itemUnit.id });
  if (!done.length) return { ok: false, error: "ပစ္စည်းကို ရှာမတွေ့ပါ။" };
  refresh();
  return { ok: true, code };
}

async function codeOf(shopId: string, key: string) {
  const [itemId, sub = ""] = key.split(":");
  const id = sub.slice(1);
  if (sub[0] === "v") return (await db.select({ c: itemVariant.barcode }).from(itemVariant).where(and(eq(itemVariant.id, id), eq(itemVariant.shopId, shopId))))[0]?.c ?? null;
  if (sub[0] === "u") return (await db.select({ c: itemUnit.barcode }).from(itemUnit).where(and(eq(itemUnit.id, id), eq(itemUnit.shopId, shopId))))[0]?.c ?? null;
  return (await db.select({ c: catalogItem.barcode }).from(catalogItem).where(and(eq(catalogItem.id, itemId), eq(catalogItem.shopId, shopId))))[0]?.c ?? null;
}
