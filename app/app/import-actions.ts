"use server";

import { refreshShop as refresh } from "@/lib/session";
import { importCatalog } from "@/lib/import-catalog";
import { importCustomers } from "@/lib/import-customers";
import type { ImportResult } from "@/lib/import-types";
import { has, requireShop } from "@/lib/session";
import { readSheet } from "@/lib/sheet-read";
import { shopMoney } from "@/lib/shop-settings";

/*
 * Excel / CSV imports. Called twice with the same file: commit=false checks
 * it and returns what would happen, commit=true does it. Every call re-reads
 * the file and re-checks permissions.
 */

export async function importItemsFile(kind: "product" | "service", commit: boolean, form: FormData): Promise<ImportResult> {
  const { shop, actor } = await requireShop({ perm: "catalog" });
  const read = await readSheet(form.get("file"));
  if (!read.ok) return read;
  const summary = await importCatalog({
    shopId: shop.id,
    kind: kind === "service" ? "service" : "product",
    sheet: read.sheet,
    money: shopMoney(shop),
    canCost: has(actor, "viewCost"),
    update: form.get("update") !== "off",
    commit,
    by: actor.name,
  });
  if (commit) refresh();
  return { ok: true, summary, done: commit };
}

export async function importCustomersFile(commit: boolean, form: FormData): Promise<ImportResult> {
  const { shop } = await requireShop({ perm: "customers" });
  const read = await readSheet(form.get("file"));
  if (!read.ok) return read;
  const summary = await importCustomers({ shopId: shop.id, sheet: read.sheet, update: form.get("update") !== "off", commit });
  if (commit) refresh();
  return { ok: true, summary, done: commit };
}
