"use server";

import { eq } from "drizzle-orm";
import { refreshShop as refresh } from "@/lib/session";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { shop } from "@/lib/db/schema";
import { requireOwner } from "@/lib/session";
import { MAX_EXTRA_PRESETS, shopSettings, type ExtraPreset } from "@/lib/shop-settings";

export type PresetsResult = { ok: true } | { ok: false; error: string; index?: number };

/** The extra-charge buttons the till offers, in order (owner only). */
export async function saveExtraPresets(input: ExtraPreset[]): Promise<PresetsResult> {
  const { shop: row, session } = await requireOwner();
  const list = (Array.isArray(input) ? input : []).slice(0, MAX_EXTRA_PRESETS);
  const seen = new Set<string>();
  const extras: ExtraPreset[] = [];
  for (const [i, x] of list.entries()) {
    const label = typeof x?.label === "string" ? x.label.trim().replace(/\s+/g, " ").slice(0, 40) : "";
    if (!label) return { ok: false, error: "နာမည် ထည့်ပါ။", index: i };
    if (seen.has(label.toLowerCase())) return { ok: false, error: `“${label}” နှစ်ခါ ပါနေပါတယ်။`, index: i };
    seen.add(label.toLowerCase());
    const amount = Number.isFinite(x.amount) ? Math.max(0, Math.min(10_000_000, Math.round(x.amount))) : 0;
    extras.push({ label, amount, ...(x.delivery === true ? { delivery: true } : {}) });
  }
  await db.update(shop).set({ settings: { ...shopSettings(row.settings), extras } }).where(eq(shop.id, row.id));
  await audit(row.id, { id: session.user.id, name: session.user.name }, "shop.settings_updated", { part: "extras" });
  refresh();
  return { ok: true };
}
