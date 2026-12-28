import { DEFAULT_CURRENCY, isCurrency, isRate, MAX_FX, money, type CurrencyCode, type FxRate, type Money } from "./currency";
import type { PaymentMethod } from "./db/schema";

/*
 * Per-shop preferences the owner sets on /app/settings. Stored as one jsonb
 * column; read through `shopSettings()` so missing keys fall back to defaults
 * and older rows keep working when a setting is added.
 */

export type PayAccount = { name: string; number: string };

/** A charge the till can add on top of the bill (delivery, packing …), with its usual price (0 = type it each time). */
export type ExtraPreset = { label: string; amount: number; /** This button is the delivery fee (ပို့ခ). */ delivery?: boolean };
export const MAX_EXTRA_PRESETS = 8;

/** Paper the receipt is laid out for: thermal rolls or a page invoice. */
export const PAPERS = ["58", "80", "a5", "a4"] as const;
export type Paper = (typeof PAPERS)[number];
export const PAPER_INFO: Record<Paper, { label: string; hint: string }> = {
  "58": { label: "58mm", hint: "Thermal အသေး · Bluetooth လက်ကိုင်စက်" },
  "80": { label: "80mm", hint: "Thermal အကြီး · ကောင်တာစက်" },
  a5: { label: "A5", hint: "Invoice · A4 တစ်ဝက်" },
  a4: { label: "A4", hint: "Invoice · လက်ကား၊ ကုမ္ပဏီ" },
};
export const isPaper = (v: unknown): v is Paper => (PAPERS as readonly unknown[]).includes(v);

/** Receipt / invoice designs. Thermal rolls print black only, so "brand" falls back to the boxed look there. */
export const RECEIPT_STYLES = ["grid", "brand", "classic"] as const;
export type ReceiptStyle = (typeof RECEIPT_STYLES)[number];
export const STYLE_INFO: Record<ReceiptStyle, { label: string; hint: string }> = {
  grid: { label: "ဇယားကွက်", hint: "ကွက်ကွက်လေးတွေ၊ ဆိုင်တိုင်း ရင်းနှီး" },
  brand: { label: "ပန်းရောင်", hint: "အရောင် print စက်အတွက်" },
  classic: { label: "ရိုးရိုး", hint: "မျဉ်းပဲ၊ မှင်ချွေတာ" },
};
export const isReceiptStyle = (v: unknown): v is ReceiptStyle => (RECEIPT_STYLES as readonly unknown[]).includes(v);

export type ShopSettings = {
  logoUrl?: string | null;
  receipt: {
    /** Default paper for printing. */
    paper: Paper;
    /** Design of the printed copy. */
    style: ReceiptStyle;
    /** What the shop sells, under the name ("လျှပ်စစ်ပစ္စည်း အမျိုးမျိုး ရောင်းဝယ်ရေး"). */
    tagline: string;
    /** Print the shop phone / address under the name. */
    showPhone: boolean;
    showAddress: boolean;
    /** Big line at the bottom ("ကျေးဇူးတင်ပါတယ်"). */
    thanks: string;
    /** Small line under it (return policy, Viber, Facebook page …). */
    footer: string;
  };
  /** Payment methods offered at the till, in display order. Cash is always on. */
  methods: PaymentMethod[];
  /** Wallet / bank account a customer pays into, shown when that method is picked. */
  accounts: Partial<Record<PaymentMethod, PayAccount>>;
  /** Days until a credit sale counts as due. */
  creditDays: number;
  /** Extra charges offered as one-tap buttons at the till. */
  extras: ExtraPreset[];
  /** Currency every price and payment is in (see lib/currency.ts). */
  currency: CurrencyCode;
  /** Other currencies taken as cash at the till, with today's rate. */
  fx: FxRate[];
};

export const DEFAULT_SETTINGS: ShopSettings = {
  receipt: { paper: "80", style: "grid", tagline: "", showPhone: true, showAddress: true, thanks: "ကျေးဇူးတင်ပါတယ်", footer: "နောက်လည်း လာခဲ့ပါဦးနော်" },
  methods: ["cash", "kbzpay", "wavepay", "ayapay", "bank"],
  accounts: {},
  creditDays: 14,
  extras: [
    { label: "ပို့ခ", amount: 0, delivery: true },
    { label: "ထုပ်ပိုးခ", amount: 0 },
    { label: "Service charge", amount: 0 },
  ],
  currency: DEFAULT_CURRENCY,
  fx: [],
};

export const CREDIT_DAY_CHOICES = [7, 14, 30, 60] as const;

/** Stored value merged over the defaults. */
export function shopSettings(stored: Partial<ShopSettings> | null | undefined): ShopSettings {
  const s = stored ?? {};
  const methods = Array.isArray(s.methods) && s.methods.length ? s.methods : DEFAULT_SETTINGS.methods;
  return {
    logoUrl: s.logoUrl ?? null,
    receipt: { ...DEFAULT_SETTINGS.receipt, ...(s.receipt ?? {}), paper: isPaper(s.receipt?.paper) ? s.receipt.paper : DEFAULT_SETTINGS.receipt.paper, style: isReceiptStyle(s.receipt?.style) ? s.receipt.style : DEFAULT_SETTINGS.receipt.style },
    methods: methods.includes("cash") ? methods : ["cash", ...methods],
    accounts: s.accounts ?? {},
    creditDays: Number.isInteger(s.creditDays) && s.creditDays! > 0 ? s.creditDays! : DEFAULT_SETTINGS.creditDays,
    extras: Array.isArray(s.extras) ? s.extras.filter((x) => x && typeof x.label === "string" && x.label).slice(0, MAX_EXTRA_PRESETS) : DEFAULT_SETTINGS.extras,
    currency: isCurrency(s.currency) ? s.currency : DEFAULT_CURRENCY,
    fx: Array.isArray(s.fx)
      ? s.fx
          .filter((x) => x && isCurrency(x.code) && x.code !== (isCurrency(s.currency) ? s.currency : DEFAULT_CURRENCY) && isRate(x.rate))
          .slice(0, MAX_FX)
          .map((x) => ({ code: x.code, rate: x.rate, at: typeof x.at === "string" ? x.at : new Date(0).toISOString(), ...(x.off === true ? { off: true } : {}) }))
      : [],
  };
}

/** What the printed / on-screen receipt shows about the shop. */
export type ReceiptInfo = { name: string; tagline: string; phone: string | null; address: string | null; thanks: string; footer: string; paper: Paper; style: ReceiptStyle; currency: CurrencyCode };

export function receiptInfo(shop: { name: string; phone: string | null; address: string | null; settings: Partial<ShopSettings> | null }): ReceiptInfo {
  const s = shopSettings(shop.settings);
  const r = s.receipt;
  return { name: shop.name, tagline: r.tagline, phone: r.showPhone ? shop.phone : null, address: r.showAddress ? shop.address : null, thanks: r.thanks, footer: r.footer, paper: r.paper, style: r.style, currency: s.currency };
}

/** The shop's money formatter (server side; client components use useMoney()). */
export function shopMoney(shop: { settings: Partial<ShopSettings> | null }): Money {
  return money(shopSettings(shop.settings).currency);
}

/** What the till needs from the settings: receipt text and the payment methods on offer. */
export type TillConfig = { receipt: ReceiptInfo; methods: PaymentMethod[]; accounts: ShopSettings["accounts"]; extras: ExtraPreset[]; fx: FxRate[] };

export function tillConfig(shop: { name: string; phone: string | null; address: string | null; settings: Partial<ShopSettings> | null }): TillConfig {
  const s = shopSettings(shop.settings);
  return { receipt: receiptInfo(shop), methods: s.methods, accounts: s.accounts, extras: s.extras, fx: s.fx.filter((x) => !x.off) };
}

/** Delivery label sizes: a 4×6" label sticker, or the 80mm receipt roll. */
export const LABEL_SIZES = ["100x150", "80"] as const;
export type LabelSize = (typeof LABEL_SIZES)[number];
export const LABEL_INFO: Record<LabelSize, { label: string; hint: string }> = {
  "100x150": { label: "100×150", hint: "Label sticker (4×6\") · label printer" },
  "80": { label: "80mm", hint: "Receipt စက္ကူ လိပ်ပေါ်မှာ" },
};
export const isLabelSize = (v: unknown): v is LabelSize => (LABEL_SIZES as readonly unknown[]).includes(v);
