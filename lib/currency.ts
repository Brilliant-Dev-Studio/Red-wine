/*
 * The shop's currency. Every money amount in the database is a whole number
 * of the currency's smallest unit: kyat for MMK (no decimals), satang for THB,
 * cents for USD … so existing kyat data needs no migration. Never format money
 * with a hard-coded "ကျပ်" — use money(code) (server) or useMoney() (client).
 */

export const CURRENCY_CODES = ["MMK", "THB", "CNY", "USD", "SGD"] as const;
export type CurrencyCode = (typeof CURRENCY_CODES)[number];
export const DEFAULT_CURRENCY: CurrencyCode = "MMK";
export const isCurrency = (v: unknown): v is CurrencyCode => (CURRENCY_CODES as readonly unknown[]).includes(v);

type Def = {
  /** Word after an amount: "5,000 ကျပ်". */
  unit: string;
  /** Short sign for tight places (chart axes): "Ks", "฿". */
  symbol: string;
  /** Name in the currency picker. */
  name: string;
  /** Decimal places of the smallest unit. */
  dec: 0 | 2;
  /** Cash notes customers hand over, in whole currency units (quick-cash buttons). */
  notes: number[];
  /** Handy "round to" steps for bulk price changes, in whole currency units. */
  steps: number[];
  /** Handy amounts for "+ / −" buttons, in whole currency units. */
  quick: number[];
  /** Tip buttons at the till, in whole currency units. */
  tips: number[];
};

export const CURRENCY_DEFS: Record<CurrencyCode, Def> = {
  MMK: { unit: "ကျပ်", symbol: "Ks", name: "မြန်မာ ကျပ် (MMK)", dec: 0, notes: [1000, 5000, 10000, 50000], steps: [10, 50, 100], quick: [50, 100, 200, 500], tips: [500, 1000, 2000, 5000] },
  THB: { unit: "ဘတ်", symbol: "฿", name: "ထိုင်း ဘတ် (THB)", dec: 2, notes: [20, 50, 100, 500, 1000], steps: [1, 5, 10], quick: [1, 5, 10, 20], tips: [20, 50, 100, 200] },
  CNY: { unit: "ယွမ်", symbol: "¥", name: "တရုတ် ယွမ် (CNY)", dec: 2, notes: [10, 20, 50, 100], steps: [0.5, 1, 5], quick: [1, 2, 5, 10], tips: [5, 10, 20, 50] },
  USD: { unit: "ဒေါ်လာ", symbol: "$", name: "အမေရိကန် ဒေါ်လာ (USD)", dec: 2, notes: [5, 10, 20, 50, 100], steps: [0.05, 0.5, 1], quick: [0.5, 1, 2, 5], tips: [1, 2, 5, 10] },
  SGD: { unit: "စင်ကာပူဒေါ်လာ", symbol: "S$", name: "စင်ကာပူ ဒေါ်လာ (SGD)", dec: 2, notes: [2, 5, 10, 50, 100], steps: [0.05, 0.5, 1], quick: [0.5, 1, 2, 5], tips: [1, 2, 5, 10] },
};

export type Money = {
  code: CurrencyCode;
  unit: string;
  symbol: string;
  /** Label inside a money input box: the unit word when short, else the symbol. */
  tag: string;
  dec: 0 | 2;
  /** Smallest units in one whole unit: 1 for MMK, 100 for THB / USD. */
  scale: number;
  /** "12,500" / "12.50" — the number only; decimals only when there are some. */
  fmt: (minor: number) => string;
  /** "12,500 ကျပ်". */
  amt: (minor: number) => string;
  /** Short form for chart axes: "12.5K". */
  short: (minor: number) => string;
  /** Typed text → smallest units. Accepts Myanmar digits, commas and one ".". */
  parse: (text: string) => number;
  /** Whole currency units (e.g. a note, a rounding step) → smallest units. */
  of: (whole: number) => number;
  notes: number[];
  steps: number[];
  quick: number[];
  tips: number[];
};

const cache = new Map<CurrencyCode, Money>();

export function money(code: string | null | undefined = DEFAULT_CURRENCY): Money {
  const c: CurrencyCode = isCurrency(code) ? code : DEFAULT_CURRENCY;
  const hit = cache.get(c);
  if (hit) return hit;
  const d = CURRENCY_DEFS[c];
  const scale = d.dec === 2 ? 100 : 1;
  const nf = new Intl.NumberFormat("en-US", { minimumFractionDigits: 0, maximumFractionDigits: d.dec });
  const full = new Intl.NumberFormat("en-US", { minimumFractionDigits: d.dec, maximumFractionDigits: d.dec });
  const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
  const fmt = (minor: number) => {
    const v = minor / scale;
    // 12.5 → "12.50", never "12.5"; whole amounts stay "12".
    return Number.isInteger(v) ? nf.format(v) : full.format(v);
  };
  const m: Money = {
    code: c,
    unit: d.unit,
    symbol: d.symbol,
    tag: Array.from(d.unit).length <= 6 ? d.unit : d.symbol,
    dec: d.dec,
    scale,
    fmt,
    amt: (minor) => `${fmt(minor)} ${d.unit}`,
    short: (minor) => compact.format(minor / scale),
    parse: (text) => {
      const s = String(text)
        .replace(/[၀-၉]/g, (x) => String(x.charCodeAt(0) - 0x1040))
        .replace(/[^\d.]/g, "");
      if (!s) return 0;
      if (d.dec === 0) return Number(s.replace(/\./g, "")) || 0;
      const [i = "", f = ""] = s.split(".");
      return (Number(i) || 0) * scale + (Number(`${f}00`.slice(0, 2)) || 0);
    },
    of: (whole) => Math.round(whole * scale),
    notes: d.notes,
    steps: d.steps,
    quick: d.quick,
    tips: d.tips,
  };
  cache.set(c, m);
  return m;
}

/* ---------- other currencies taken at the till ---------- */

/** A currency the shop accepts besides its own: 1 whole `code` = `rate` whole shop-currency units. */
export type FxRate = {
  code: CurrencyCode;
  /** 1 of this currency = `rate` of the shop currency (whole units). */
  rate: number;
  /** ISO time the rate was last set. */
  at: string;
  /** True: rate kept (for switching the shop currency) but not taken as cash at the till. */
  off?: boolean;
};
export const MAX_FX = 4;

export const isRate = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n > 0 && n <= 1_000_000_000;

/** What to ask for in the foreign currency: the bill converted, rounded UP to a whole foreign unit. */
export function fxNeed(baseMinor: number, base: Money, f: Money, rate: number) {
  return Math.ceil(baseMinor / base.scale / rate - 1e-9) * f.scale;
}

/** What foreign money handed over is worth in the shop currency (smallest units). */
export function fxValue(fxMinor: number, base: Money, f: Money, rate: number) {
  return Math.round((fxMinor / f.scale) * rate * base.scale);
}

/** "1 ဘတ် = 120 ကျပ်". */
export function fxLabel(base: Money, f: Money, rate: number) {
  return `1 ${f.unit} = ${new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 }).format(rate)} ${base.unit}`;
}
