"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { uploadPhoto } from "@/lib/media";
import { eq, sql } from "drizzle-orm";
import { refreshShop as refresh } from "@/lib/session";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { catalogItem, itemUnit, itemVariant, PAYMENT_METHODS, shop, type PaymentMethod } from "@/lib/db/schema";
import { CURRENCY_CODES, isCurrency, isRate, MAX_FX, money, type FxRate } from "@/lib/currency";
import { requireOwner, shopRequest } from "@/lib/session";
import { isPaper, isReceiptStyle, shopSettings, type PayAccount, type ShopSettings } from "@/lib/shop-settings";

export type SettingsResult = { ok: true } | { ok: false; error: string; field?: string };

const clean = (s: unknown, max: number) => (typeof s === "string" ? s.trim().replace(/[ \t]+/g, " ").slice(0, max) : "");
const digits = (s: string) => s.replace(/[၀-၉]/g, (d) => String(d.charCodeAt(0) - 0x1040));

async function owner() {
  const { session, shop: row } = await requireOwner();
  return { row, actor: { id: session.user.id, name: session.user.name } };
}

async function saveSettings(id: string, next: ShopSettings) {
  await db.update(shop).set({ settings: next }).where(eq(shop.id, id));
}

/** Shop name, phone and address (shown on receipts). */
export async function saveShopInfo(input: { name: string; phone: string; address: string }): Promise<SettingsResult> {
  const { row, actor } = await owner();
  const name = clean(input.name, 80);
  if (!name) return { ok: false, error: "ဆိုင်နာမည် ထည့်ပါ။", field: "name" };
  const phone = digits(clean(input.phone, 40)).replace(/[^\d+\-, ]/g, "") || null;
  if (phone && phone.replace(/\D/g, "").length < 6) return { ok: false, error: "ဖုန်းနံပါတ် မှန်အောင် ထည့်ပါ။", field: "phone" };
  const address = (typeof input.address === "string" ? input.address.trim().slice(0, 300) : "") || null;
  await db.update(shop).set({ name, phone, address }).where(eq(shop.id, row.id));
  await audit(row.id, actor, "shop.settings_updated", { part: "info" });
  refresh();
  return { ok: true };
}

export async function saveReceipt(input: ShopSettings["receipt"]): Promise<SettingsResult> {
  const { row, actor } = await owner();
  const cur = shopSettings(row.settings);
  const receipt = { paper: isPaper(input.paper) ? input.paper : cur.receipt.paper, style: isReceiptStyle(input.style) ? input.style : cur.receipt.style, tagline: clean(input.tagline, 80), showPhone: !!input.showPhone, showAddress: !!input.showAddress, thanks: clean(input.thanks, 60), footer: clean(input.footer, 160) };
  await saveSettings(row.id, { ...cur, receipt });
  await audit(row.id, actor, "shop.settings_updated", { part: "receipt" });
  refresh();
  return { ok: true };
}

const isMethod = (m: unknown): m is PaymentMethod => (PAYMENT_METHODS as readonly unknown[]).includes(m);

export async function savePayments(input: { methods: string[]; accounts: Partial<Record<string, PayAccount>>; creditDays: number }): Promise<SettingsResult> {
  const { row, actor } = await owner();
  const cur = shopSettings(row.settings);
  const methods = PAYMENT_METHODS.filter((m) => m === "cash" || input.methods.includes(m));
  const accounts: ShopSettings["accounts"] = {};
  for (const [k, v] of Object.entries(input.accounts ?? {})) {
    if (!isMethod(k) || k === "cash" || !v) continue;
    const name = clean(v.name, 60);
    const number = digits(clean(v.number, 40));
    if (name || number) accounts[k] = { name, number };
  }
  if (!Number.isInteger(input.creditDays) || input.creditDays < 1 || input.creditDays > 365) return { ok: false, error: "အကြွေး ရက် ၁ ကနေ ၃၆၅ ကြား ထည့်ပါ။", field: "creditDays" };
  await saveSettings(row.id, { ...cur, methods, accounts, creditDays: input.creditDays });
  await audit(row.id, actor, "shop.settings_updated", { part: "payments" });
  refresh();
  return { ok: true };
}

/**
 * The shop's currency. Amounts are stored as whole smallest units, so a
 * currency with cents would read old kyat sales 100× too small: it can only
 * change while the shop has no sales yet.
 */
/**
 * The shop's own currency. Any time, by the owner.
 *
 * `typed` (or else the saved rate for that currency): 1 new whole unit =
 * `rate` old whole units. Every catalog price and cost, the
 * till's extra-charge presets and the other rates are converted with it in one
 * transaction; the old currency joins the list at the same rate and stays
 * taken as cash. Sales are history and stay as recorded.
 */
export async function saveCurrency(code: string, typed?: number): Promise<SettingsResult> {
  const { row, actor } = await owner();
  if (!isCurrency(code)) return { ok: false, error: "Currency ရွေးပါ။" };
  const cur = shopSettings(row.settings);
  if (cur.currency === code) return { ok: true };
  // the rate typed when switching wins; else the one already saved
  const rate = typed != null ? typed : (cur.fx.find((x) => x.code === code)?.rate ?? 0);
  if (!isRate(rate)) return { ok: false, error: "ပေါက်ဈေး ထည့်ပါ။", field: "currency-rate" };

  const from = money(cur.currency);
  const to = money(code);
  // old minor units → new minor units
  const k = to.scale / (from.scale * rate);
  const conv = (minor: number) => Math.round(minor * k);
  const now = new Date().toISOString();
  // keep 10 significant digits so tiny rates (1 ကျပ် = 0.000222… $) survive the round trip
  const round6 = (n: number) => Number(n.toPrecision(10));
  // 1 X = r old  →  1 X = r / rate new; the old currency itself = 1 / rate new
  const fx: FxRate[] = cur.fx
    .filter((x) => x.code !== code)
    .map((x) => ({ ...x, rate: round6(x.rate / rate), at: now }))
    .filter((x) => isRate(x.rate));
  const back = round6(1 / rate);
  if (fx.length < MAX_FX && isRate(back)) fx.unshift({ code: cur.currency, rate: back, at: now });
  fx.sort((a, b) => CURRENCY_CODES.indexOf(a.code) - CURRENCY_CODES.indexOf(b.code));
  const next: ShopSettings = { ...cur, currency: code, fx, extras: cur.extras.map((x) => ({ ...x, amount: conv(x.amount) })) };

  let items = 0;
  await db.transaction(async (tx) => {
    const k$ = sql.raw(String(k));
    const r = await tx
      .update(catalogItem)
      .set({
        price: sql`round(${catalogItem.price} * ${k$})::int`,
        cost: sql`round(${catalogItem.cost} * ${k$})::int`,
        wholesalePrice: sql`round(${catalogItem.wholesalePrice} * ${k$})::int`,
      })
      .where(eq(catalogItem.shopId, row.id))
      .returning({ id: catalogItem.id });
    items = r.length;
    await tx.update(itemVariant).set({ price: sql`round(${itemVariant.price} * ${k$})::int` }).where(eq(itemVariant.shopId, row.id));
    await tx.update(itemUnit).set({ price: sql`round(${itemUnit.price} * ${k$})::int` }).where(eq(itemUnit.shopId, row.id));
    await tx.update(shop).set({ settings: next }).where(eq(shop.id, row.id));
  });
  await audit(row.id, actor, "shop.settings_updated", { part: "currency", from: cur.currency, to: code, rate, items });
  refresh();
  return { ok: true };
}

/**
 * The exchange-rate list: one rate per other currency (1 foreign = rate shop
 * currency), and whether the till takes it as cash. A rate with cash off is
 * still kept, for switching the shop currency.
 */
export async function saveFx(input: { code: string; rate: number; cash: boolean }[]): Promise<SettingsResult> {
  const { row, actor } = await owner();
  const cur = shopSettings(row.settings);
  const list = (Array.isArray(input) ? input : []).slice(0, MAX_FX);
  const fx: FxRate[] = [];
  for (const x of list) {
    if (!isCurrency(x?.code) || x.code === cur.currency || fx.some((y) => y.code === x.code)) continue;
    const cash = x.cash === true;
    if (!x.rate && !cash) continue;
    if (!isRate(x.rate)) return { ok: false, error: "ပေါက်ဈေး မှန်အောင် ထည့်ပါ (၀ ထက် ကြီးရမယ်)။", field: `fx-${x.code}` };
    const rate = Number(x.rate.toPrecision(10));
    const old = cur.fx.find((y) => y.code === x.code);
    // keep the old time when the rate did not change, so "updated" stays honest
    fx.push({ code: x.code, rate, at: old && old.rate === rate ? old.at : new Date().toISOString(), ...(cash ? {} : { off: true }) });
  }
  await saveSettings(row.id, { ...cur, fx });
  await audit(row.id, actor, "shop.settings_updated", { part: "fx", fx: fx.map((x) => `${x.code}=${x.rate}${x.off ? "" : "+cash"}`).join(",") });
  refresh();
  return { ok: true };
}

export async function saveIdentityPhoto(kind: "profiles" | "logos", file: File | null) {
  const { shop: row, session } = await requireOwner();
  if (kind !== "profiles" && kind !== "logos") throw new Error("Unknown image type");
  try {
    const url = file === null ? null : await uploadPhoto(row.ownerId, kind, file);
    if (kind === "profiles") {
      const incoming = await headers();
      // Keep the native identity isolated from any browser cookies.
      const authHeaders = shopRequest.getStore()
        ? new Headers({ authorization: incoming.get("authorization") ?? "" })
        : incoming;
      await auth.api.updateUser({ headers: authHeaders, body: { image: url } });
    } else {
      await db.update(shop).set({
        settings: sql`${shop.settings} || ${JSON.stringify({ logoUrl: url })}::jsonb`,
      }).where(eq(shop.id, row.id));
      await audit(row.id, session.user, "shop.settings_updated", { part: "info" });
    }
    refresh();
    return { ok: true as const, url };
  } catch (error) {
    console.error("Identity photo save failed", error instanceof Error ? error.name : "unknown");
    return { ok: false as const, error: "ပုံသိမ်းမရပါ။ ခဏနေ ပြန်စမ်းပါ။" };
  }
}
