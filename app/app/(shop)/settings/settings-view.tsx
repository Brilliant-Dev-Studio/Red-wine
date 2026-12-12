"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { MethodMark, METHODS } from "@/app/_components/payment-method";
import { Card } from "@/app/_components/ui/card";
import { Spinner } from "@/app/_components/ui/spinner";
import type { PaymentMethod } from "@/lib/db/schema";
import { CREDIT_DAY_CHOICES, PAPER_INFO, PAPERS, RECEIPT_STYLES, STYLE_INFO, type Paper, type PayAccount, type ReceiptStyle, type ShopSettings } from "@/lib/shop-settings";
import { PaperFrame } from "@/app/_components/print/paper-frame";
import { PAPER_CSS, PrintDocument } from "@/app/_components/print/print-doc";
import type { PrintDoc } from "@/lib/print-data";
import { useMoney } from "@/app/_components/money";
import { CURRENCY_CODES, CURRENCY_DEFS, money, type CurrencyCode, type FxRate } from "@/lib/currency";
import { saveCurrency, saveFx, savePayments, saveReceipt, saveShopInfo, type SettingsResult } from "./actions";

const input = "h-12 w-full rounded-2xl bg-white px-4 text-[16px] outline-none ring-1 ring-black/10 placeholder:text-ink-dim/60 focus:ring-2 focus:ring-pink-400 aria-[invalid=true]:ring-red-400";

/** Save button + result line, shared by every settings form. */
function useSave() {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<SettingsResult | null>(null);
  const run = (fn: () => Promise<SettingsResult>) => {
    setResult(null);
    start(async () => setResult(await fn()));
  };
  return { pending, result, run, clear: () => setResult(null) };
}

function SaveBar({ dirty, pending, result, onSave }: { dirty: boolean; pending: boolean; result: SettingsResult | null; onSave: () => void }) {
  return (
    <div className="mt-5 flex flex-col-reverse gap-3 border-t border-black/[.06] pt-4 sm:flex-row sm:items-center sm:justify-end">
      <p role="status" aria-live="polite" className="text-[13.5px] leading-[1.6] sm:mr-auto">
        {result?.ok && !dirty ? <span className="font-semibold text-emerald-700">✓ သိမ်းပြီးပါပြီ</span> : null}
        {result && !result.ok ? <span className="text-red-700">{result.error}</span> : null}
        {dirty && !pending && !result ? <span className="text-ink-dim">မသိမ်းရသေးပါ</span> : null}
      </p>
      <button
        type="button"
        onClick={onSave}
        disabled={!dirty || pending}
        aria-busy={pending}
        className="btn-primary flex h-12 w-full items-center justify-center gap-2 rounded-2xl px-8 text-[15px] font-semibold disabled:opacity-50 sm:w-auto sm:min-w-[9rem]"
      >
        {pending ? <Spinner className="h-5 w-5" /> : null}
        သိမ်းမယ်
      </button>
    </div>
  );
}

function Field({ label, hint, htmlFor, children }: { label: string; hint?: string; htmlFor: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-semibold text-ink-dim">
        {label}
      </label>
      {children}
      {hint ? <p className="mt-1.5 text-[12.5px] leading-[1.6] text-ink-dim">{hint}</p> : null}
    </div>
  );
}

function Switch({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex min-h-[56px] w-full items-center gap-3 px-3.5 py-2.5 text-left hover:bg-[#fcf8fa]">
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold leading-[1.5]">{label}</span>
        {hint ? <span className="block text-[12.5px] leading-[1.5] text-ink-dim">{hint}</span> : null}
      </span>
      <span aria-hidden className={`relative h-7 w-12 shrink-0 rounded-full transition-colors motion-reduce:transition-none ${checked ? "bg-pink-600" : "bg-[#d9d4d6]"}`}>
        <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-[left] motion-reduce:transition-none ${checked ? "left-[22px]" : "left-0.5"}`} />
      </span>
    </button>
  );
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/* ---------- shop ---------- */

export function ShopInfoForm({ initial, facts }: { initial: { name: string; phone: string; address: string }; facts: [string, string][] }) {
  const [saved, setSaved] = useState(initial);
  const [f, setF] = useState(initial);
  const save = useSave();
  const dirty = !same(f, saved);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => (setF({ ...f, [k]: e.target.value }), save.clear());
  const bad = (k: string) => (save.result && !save.result.ok && save.result.field === k ? true : undefined);

  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_300px] lg:grid-cols-[minmax(0,1fr)_340px] md:items-start">
      <Card title="ဆိုင် အချက်အလက်" icon="store" hint="ပြေစာ ပေါ်မှာ ပေါ်မယ်">
        <div className="space-y-4">
          <Field label="ဆိုင်နာမည်" htmlFor="set-name">
            <input id="set-name" value={f.name} onChange={set("name")} maxLength={80} autoComplete="organization" aria-invalid={bad("name")} className={input} />
          </Field>
          <Field label="ဖုန်း" htmlFor="set-phone" hint="နံပါတ် တစ်ခုထက် ပိုရင် ကော်မာ (,) ခြားပါ">
            <input
              id="set-phone"
              value={f.phone}
              onChange={set("phone")}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="09…"
              maxLength={40}
              aria-invalid={bad("phone")}
              className={`num ${input}`}
            />
          </Field>
          <Field label="လိပ်စာ" htmlFor="set-address">
            <textarea
              id="set-address"
              value={f.address}
              onChange={set("address")}
              rows={3}
              maxLength={300}
              autoComplete="street-address"
              placeholder="အမှတ်၊ လမ်း၊ မြို့နယ်"
              className={`${input} h-auto py-3 leading-[1.6]`}
            />
          </Field>
        </div>
        <SaveBar
          dirty={dirty}
          pending={save.pending}
          result={save.result}
          onSave={() =>
            save.run(async () => {
              const res = await saveShopInfo(f);
              if (res.ok) setSaved(f);
              return res;
            })
          }
        />
      </Card>

      <Card title="EasyPOS ကနေ သတ်မှတ်ထားတာ" icon="clipboard">
        <dl className="divide-y divide-black/[.05] text-[14px]">
          {facts.map(([k, v]) => (
            <div key={k} className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-ink-dim">{k}</dt>
              <dd className="min-w-0 truncate text-right font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-[12.5px] leading-[1.6] text-ink-dim">ပြောင်းချင်ရင် EasyPOS ကို ဆက်သွယ်ပါ။</p>
      </Card>
    </div>
  );
}

/* ---------- currency ---------- */

const toNum = (t: string) => Number(t.replace(/[၀-၉]/g, (d) => String(d.charCodeAt(0) - 0x1040)).replace(/[^\d.]/g, ""));
const cleanNum = (t: string) => t.replace(/[^\d၀-၉.]/g, "").replace(/(\..*)\./g, "$1");
const r6 = (n: number) => Math.round(n * 1e6) / 1e6;

/** Rough worth of one whole unit, only to write a rate as "1 bigger = N smaller". */
const WORTH: Record<CurrencyCode, number> = { MMK: 1, THB: 2, CNY: 3, SGD: 4, USD: 5 };

/**
 * One rate between two currencies, written the way people say it: the more
 * valuable one first ("1 ဒေါ်လာ = 4,500 ကျပ်", not "1 ကျပ် = 0.00022 ဒေါ်လာ").
 * `value` is always 1 `a` = value `b`; the input shows it flipped when `b` is bigger.
 */
function RateInput({ id, a, b, value, onChange, invalid }: { id: string; a: CurrencyCode; b: CurrencyCode; value: string; onChange: (t: string) => void; invalid?: boolean }) {
  const flip = WORTH[b] > WORTH[a];
  const [hi, lo] = flip ? [b, a] : [a, b];
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="num shrink-0 whitespace-nowrap text-[14px] font-semibold">
        1 {money(hi).unit} =
      </label>
      <div className="relative min-w-0 flex-1">
        <input
          id={id}
          value={value}
          onChange={(e) => onChange(cleanNum(e.target.value))}
          inputMode="decimal"
          autoComplete="off"
          placeholder="0"
          aria-invalid={invalid}
          className={`num ${input} pr-24 text-right font-semibold`}
        />
        <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[13px] text-ink-dim">{money(lo).tag}</span>
      </div>
    </div>
  );
}
/** Text shown in a RateInput for a stored "1 a = rate b". */
const rateShown = (a: CurrencyCode, b: CurrencyCode, rate: number) => (rate ? String(WORTH[b] > WORTH[a] ? r6(1 / rate) : rate) : "");
/** Stored "1 a = rate b" from what the RateInput shows. */
const rateFrom = (a: CurrencyCode, b: CurrencyCode, t: string) => {
  const n = toNum(t);
  return n > 0 ? (WORTH[b] > WORTH[a] ? 1 / n : n) : 0;
};

type FxRow = { t: string; cash: boolean };

/**
 * One card for money: the shop's currency (change it by picking one and typing
 * just that rate) and the foreign cash the till takes, each with its rate.
 */
export function CurrencySettings({ currency, fx }: { currency: CurrencyCode; fx: FxRate[] }) {
  const base = money(currency);
  const others = CURRENCY_CODES.filter((c) => c !== currency);
  const savedRate = (code: CurrencyCode) => fx.find((y) => y.code === code)?.rate ?? 0;
  const start = () => Object.fromEntries(others.map((c) => [c, { t: rateShown(c, currency, savedRate(c)), cash: fx.some((y) => y.code === c && !y.off) }])) as Record<string, FxRow>;
  const [saved, setSaved] = useState(start);
  const [rows, setRows] = useState(start);
  const save = useSave();
  const list = others.map((code) => ({ code, rate: rateFrom(code, currency, rows[code].t), cash: rows[code].cash }));
  const dirty = !same(list, others.map((code) => ({ code, rate: rateFrom(code, currency, saved[code].t), cash: saved[code].cash })));
  const bad = (code: string) => (save.result && !save.result.ok && save.result.field === `fx-${code}` ? true : undefined);
  const set = (code: string, v: Partial<FxRow>) => (save.clear(), setRows((r) => ({ ...r, [code]: { ...r[code], ...v } })));

  const [changing, setChanging] = useState(false);
  const [to, setTo] = useState<CurrencyCode | null>(null);
  const [toT, setToT] = useState("");
  const switcher = useSave();
  const toRate = to ? rateFrom(to, currency, toT) : 0; // 1 new = toRate old
  const target = to ? money(to) : null;
  const sample = base.of(base.dec ? 100 : 10000);

  return (
    <Card title="ငွေကြေး" icon="money-bag">
      {/* shop currency */}
      <div className="flex items-center gap-3 rounded-2xl bg-[#fcf8fa] p-3 ring-1 ring-black/[.06]">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white text-[16px] font-bold ring-1 ring-black/[.06]">{CURRENCY_DEFS[currency].symbol}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[12.5px] leading-[1.5] text-ink-dim">ဆိုင်ငွေ · ဈေးနှုန်း၊ ပြေစာ အကုန် ဒီငွေနဲ့</span>
          <span className="block text-[15px] font-semibold leading-[1.5]">{CURRENCY_DEFS[currency].name}</span>
        </span>
        <button
          type="button"
          onClick={() => (setChanging(!changing), setTo(null), switcher.clear())}
          aria-expanded={changing}
          aria-controls="currency-change"
          className="h-11 shrink-0 whitespace-nowrap rounded-full bg-white px-4 text-[14px] font-semibold ring-1 ring-black/10 hover:bg-pink-50"
        >
          {changing ? "မပြောင်းတော့ဘူး" : "ပြောင်းမယ်"}
        </button>
      </div>

      {changing ? (
        <div id="currency-change" className="mt-3 rounded-2xl p-3 ring-2 ring-pink-200">
          <p className="mb-2 text-[13.5px] font-semibold leading-[1.6]">① ဘယ်ငွေ ပြောင်းမလဲ</p>
          <div role="radiogroup" aria-label="ဆိုင်ငွေ အသစ်" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {others.map((code) => {
              const on = to === code;
              return (
                <button
                  key={code}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => (setTo(code), setToT(rateShown(code, currency, savedRate(code))), switcher.clear())}
                  className={`flex min-h-12 items-center gap-2 rounded-xl px-3 py-2 text-left ring-1 ${on ? "bg-pink-50 ring-2 ring-pink-500" : "bg-white ring-black/10"}`}
                >
                  <span className="w-6 shrink-0 text-center text-[15px] font-bold">{CURRENCY_DEFS[code].symbol}</span>
                  <span className="text-[14px] font-semibold leading-[1.5]">{money(code).unit}</span>
                </button>
              );
            })}
          </div>
          {to && target ? (
            <div className="mt-4">
              <p className="mb-2 text-[13.5px] font-semibold leading-[1.6]">② ဒီနေ့ ပေါက်ဈေး</p>
              <RateInput id="currency-rate" a={to} b={currency} value={toT} onChange={(t) => (setToT(t), switcher.clear())} invalid={switcher.result && !switcher.result.ok ? true : undefined} />
              {toRate > 0 ? (
                <p className="num mt-2 text-[13px] leading-[1.7] text-ink-dim">
                  ပစ္စည်းဈေး အကုန် {target.unit} နဲ့ တွက်ပြောင်းမယ် · ဥပမာ {base.amt(sample)} → <b className="text-ink">{target.amt(Math.round((sample / base.scale / toRate) * target.scale))}</b>
                </p>
              ) : null}
              <p role="status" className="text-[13px] text-red-700">
                {switcher.result && !switcher.result.ok ? switcher.result.error : null}
              </p>
              <button
                type="button"
                onClick={() => switcher.run(() => saveCurrency(to, toRate))}
                disabled={switcher.pending || !(toRate > 0)}
                aria-busy={switcher.pending}
                className="btn-primary mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-2xl px-6 text-[15px] font-semibold disabled:opacity-50 sm:w-auto"
              >
                {switcher.pending ? <Spinner className="h-5 w-5" /> : null}
                {target.unit} ပြောင်းမယ်
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* foreign cash */}
      <p className="mt-5 text-[13.5px] font-semibold leading-[1.6]">တခြားငွေ လက်ခံမယ်</p>
      <p className="mb-2 text-[12.5px] leading-[1.6] text-ink-dim">ဖွင့်ထားတဲ့ ငွေကိုပဲ ပေါက်ဈေး ထည့်ပါ။ အမ်းငွေက {base.unit} နဲ့။</p>
      <ul className="divide-y divide-black/[.05] rounded-2xl ring-1 ring-black/[.06]">
        {others.map((code) => {
          const row = rows[code];
          return (
            <li key={code} className="px-3 py-1.5">
              <button
                type="button"
                role="switch"
                aria-checked={row.cash}
                onClick={() => set(code, { cash: !row.cash })}
                className="flex min-h-11 w-full items-center gap-3 text-left"
              >
                <span className="w-7 shrink-0 text-center text-[15px] font-bold">{CURRENCY_DEFS[code].symbol}</span>
                <span className="min-w-0 flex-1 text-[14px] font-semibold leading-[1.5]">{CURRENCY_DEFS[code].name}</span>
                <span aria-hidden className={`relative h-7 w-12 shrink-0 rounded-full transition-colors motion-reduce:transition-none ${row.cash ? "bg-pink-600" : "bg-[#d9d4d6]"}`}>
                  <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-[left] motion-reduce:transition-none ${row.cash ? "left-[22px]" : "left-0.5"}`} />
                </span>
              </button>
              {row.cash ? (
                <div className="pb-2 pt-1">
                  <RateInput id={`fx-${code}`} a={code} b={currency} value={row.t} onChange={(t) => set(code, { t })} invalid={bad(code)} />
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      <SaveBar
        dirty={dirty}
        pending={save.pending}
        result={save.result}
        onSave={() =>
          save.run(async () => {
            const res = await saveFx(list);
            if (res.ok) setSaved(rows);
            return res;
          })
        }
      />
    </Card>
  );
}

/* ---------- receipt ---------- */

/** On-screen width of the framed paper (content + frame margins), in mm. */
const FRAME_MM: Record<Paper, number> = { "58": 54, "80": 78, a5: 148, a4: 202 };
const MM = 96 / 25.4;

/** Shows the paper at true size (1 CSS mm = 1 mm), shrinking only when the column is too narrow. */
function TrueSize({ paper, children }: { paper: Paper; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [avail, setAvail] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setAvail(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const need = FRAME_MM[paper] * MM + 8;
  const zoom = avail ? Math.min(1, avail / need) : 1;
  return (
    <>
      <p className="mb-3 flex items-center justify-between gap-2 text-[12.5px] font-semibold leading-[1.6] text-ink-dim">
        <span className="whitespace-nowrap">နမူနာ · {PAPER_INFO[paper].label}</span>
        <span className="num whitespace-nowrap rounded-full bg-white px-2.5 py-0.5 text-[12px]">{zoom >= 0.999 ? "အရွယ်အစစ် 100%" : `${Math.round(zoom * 100)}% ချုံ့ပြထား`}</span>
      </p>
      <div ref={box} className="w-full">
        <div className="flex justify-center" style={{ zoom, visibility: avail ? "visible" : "hidden" }}>
          {children}
        </div>
      </div>
    </>
  );
}

function sampleDoc(shop: { name: string; phone: string | null; address: string | null }, r: ShopSettings["receipt"], currency: CurrencyCode): PrintDoc {
  const at = "2026-01-15T03:30:00.000Z";
  return {
    info: { name: shop.name, tagline: r.tagline, phone: r.showPhone ? shop.phone : null, address: r.showAddress ? shop.address : null, thanks: r.thanks, footer: r.footer, paper: r.paper, style: r.style, currency },
    no: "#00012",
    at,
    customer: { name: "ဒေါ်အေးခင်", phone: "09 267 444 444", address: null },
    sender: shop,
    staff: "မသီတာ",
    ticketNo: null,
    lines: [
      { name: "ကော်ဖီမစ် (၃ မျိုးစပ်)", qty: 2, unit: "ထုပ်", price: 2000, staff: null },
      { name: "ဘီစကွတ်", qty: 1, unit: null, price: 1500, staff: null },
      { name: "သောက်ရေသန့် ၁ လီတာ", qty: 6, unit: "ဗူး", price: 500, staff: null },
    ],
    qty: 9,
    subtotal: 8500,
    discount: 0,
    extras: [],
    total: 8500,
    payments: [{ label: "ငွေသား", amount: 6000, repay: false, at }],
    paidAtSale: 6000,
    tip: 0,
    tipStaff: null,
    due: 2500,
    prevDue: 3000,
    note: null,
  };
}

/** Tiny sketch of each design for the picker. */
function StyleSketch({ style }: { style: ReceiptStyle }) {
  if (style === "grid")
    return (
      <span aria-hidden className="grid h-9 w-12 shrink-0 grid-cols-3 gap-px overflow-hidden rounded-md bg-[#8b8487] p-px">
        {Array.from({ length: 9 }, (_, i) => (
          <span key={i} className={i < 3 ? "bg-[#d9d6d8]" : "bg-white"} />
        ))}
      </span>
    );
  if (style === "brand")
    return (
      <span aria-hidden className="flex h-9 w-12 shrink-0 flex-col gap-1 rounded-md bg-white p-1 ring-1 ring-black/10">
        <span className="h-1.5 rounded-sm bg-pink-600" />
        <span className="h-1 w-2/3 rounded-sm bg-[#e5e1e3]" />
        <span className="mt-auto h-2 rounded-sm bg-pink-600" />
      </span>
    );
  return (
    <span aria-hidden className="flex h-9 w-12 shrink-0 flex-col justify-center gap-1 rounded-md bg-white p-1.5 ring-1 ring-black/10">
      <span className="h-px bg-black/70" />
      <span className="h-px bg-black/30" />
      <span className="h-px bg-black/30" />
      <span className="h-0.5 bg-black/70" />
    </span>
  );
}

export function ReceiptForm({ initial, shop }: { initial: ShopSettings["receipt"]; shop: { name: string; phone: string | null; address: string | null } }) {
  const [saved, setSaved] = useState(initial);
  const [r, setR] = useState(initial);
  const save = useSave();
  const dirty = !same(r, saved);
  const patch = (p: Partial<typeof r>) => (setR({ ...r, ...p }), save.clear());
  const m = useMoney();

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-[minmax(0,11fr)_minmax(0,9fr)] md:items-start">
      <Card title="ပြေစာ ပုံစံ" icon="memo">
        <div className="space-y-4">
          <fieldset>
            <legend className="mb-2 text-[13px] font-semibold text-ink-dim">စက္ကူ အရွယ် (ပုံမှန်)</legend>
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
              {PAPERS.map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={r.paper === p}
                  onClick={() => patch({ paper: p })}
                  className="rounded-2xl px-3 py-2.5 text-left ring-1 ring-black/10 transition-colors aria-pressed:bg-pink-50 aria-pressed:ring-2 aria-pressed:ring-pink-500"
                >
                  <span className="num block text-[15px] font-bold leading-[1.5]">{PAPER_INFO[p].label}</span>
                  <span className="block text-[12px] leading-[1.5] text-ink-dim">{PAPER_INFO[p].hint}</span>
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[12.5px] leading-[1.6] text-ink-dim">Print ထုတ်တဲ့အခါ တခြား အရွယ်ကိုလည်း ပြောင်းလို့ရတယ်</p>
          </fieldset>
          <fieldset>
            <legend className="mb-2 text-[13px] font-semibold text-ink-dim">Design</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {RECEIPT_STYLES.map((st) => (
                <button
                  key={st}
                  type="button"
                  aria-pressed={r.style === st}
                  onClick={() => patch({ style: st })}
                  className="flex min-h-14 items-center gap-3 rounded-2xl px-3 py-2.5 text-left ring-1 ring-black/10 transition-colors aria-pressed:bg-pink-50 aria-pressed:ring-2 aria-pressed:ring-pink-500"
                >
                  <StyleSketch style={st} />
                  <span className="min-w-0">
                    <span className="block text-[14.5px] font-bold leading-[1.5]">{STYLE_INFO[st].label}</span>
                    <span className="block text-[12px] leading-[1.5] text-ink-dim">{STYLE_INFO[st].hint}</span>
                  </span>
                </button>
              ))}
            </div>
            {r.style === "brand" && (r.paper === "58" || r.paper === "80") ? (
              <p className="mt-1.5 text-[12.5px] leading-[1.6] text-ink-dim">Thermal စက်က အမည်းပဲ ထွက်လို့ roll မှာ ဇယားကွက် ပုံနဲ့ ထုတ်မယ်</p>
            ) : null}
          </fieldset>
          <Field label="လုပ်ငန်း အမျိုးအစား (ဆိုင်နာမည် အောက်)" htmlFor="set-tagline" hint="ဥပမာ — ဆောက်လုပ်ရေးသုံး ပစ္စည်း အမျိုးမျိုး ရောင်းဝယ်ရေး">
            <input id="set-tagline" value={r.tagline} onChange={(e) => patch({ tagline: e.target.value })} maxLength={80} autoComplete="off" className={input} />
          </Field>
          <div className="divide-y divide-black/[.05] rounded-2xl ring-1 ring-black/[.08]">
            <Switch checked={r.showPhone} onChange={(v) => patch({ showPhone: v })} label="ဆိုင် ဖုန်း ပြမယ်" hint={shop.phone ?? "ဖုန်း မထည့်ရသေး — “ဆိုင်” tab မှာ ထည့်ပါ"} />
            <Switch checked={r.showAddress} onChange={(v) => patch({ showAddress: v })} label="ဆိုင် လိပ်စာ ပြမယ်" hint={shop.address ?? "လိပ်စာ မထည့်ရသေး"} />
          </div>
          <Field label="အောက်ဆုံး စာ (အကြီး)" htmlFor="set-thanks">
            <input id="set-thanks" value={r.thanks} onChange={(e) => patch({ thanks: e.target.value })} maxLength={60} placeholder="ကျေးဇူးတင်ပါတယ်" className={input} />
          </Field>
          <Field label="အောက်ဆုံး စာ (အသေး)" htmlFor="set-footer" hint="ဥပမာ — ပစ္စည်း ၇ ရက်အတွင်း လဲလို့ရပါတယ်၊ Viber 09…">
            <textarea id="set-footer" value={r.footer} onChange={(e) => patch({ footer: e.target.value })} rows={2} maxLength={160} className={`${input} h-auto py-3 leading-[1.6]`} />
          </Field>
        </div>
        <SaveBar
          dirty={dirty}
          pending={save.pending}
          result={save.result}
          onSave={() =>
            save.run(async () => {
              const res = await saveReceipt(r);
              if (res.ok) setSaved(r);
              return res;
            })
          }
        />
      </Card>

      {/* live preview */}
      <section aria-label="ပြေစာ နမူနာ" className="pf-desk rounded-3xl p-4 sm:p-5 md:sticky md:top-24 md:max-h-[calc(100svh-7rem)] md:overflow-y-auto">
        <TrueSize paper={r.paper}>
          <PaperFrame kind={r.paper === "58" || r.paper === "80" ? "roll" : r.paper} width={PAPER_CSS[r.paper].width} feed={false}>
            <div style={{ fontSize: PAPER_CSS[r.paper].font }}>
              <PrintDocument doc={sampleDoc(shop, r, m.code)} paper={r.paper} tendered={null} />
            </div>
          </PaperFrame>
        </TrueSize>
      </section>
    </div>
  );
}

/* ---------- payments ---------- */

type Pay = { methods: PaymentMethod[]; accounts: Partial<Record<PaymentMethod, PayAccount>>; creditDays: number };

export function PaymentsForm({ initial }: { initial: Pay }) {
  const [saved, setSaved] = useState(initial);
  const [p, setP] = useState(initial);
  const save = useSave();
  const dirty = !same(p, saved);
  const patch = (x: Partial<Pay>) => (setP({ ...p, ...x }), save.clear());
  const toggle = (m: PaymentMethod) => patch({ methods: p.methods.includes(m) ? p.methods.filter((x) => x !== m) : [...p.methods, m] });
  const setAcc = (m: PaymentMethod, k: keyof PayAccount, v: string) => patch({ accounts: { ...p.accounts, [m]: { name: "", number: "", ...p.accounts[m], [k]: v } } });

  return (
    <Card title="ငွေ လက်ခံပုံ" icon="credit-card" hint="POS မှာ ဖွင့်ထားတာပဲ ပေါ်မယ်">
      <ul className="grid gap-3 lg:grid-cols-2">
        {METHODS.map((m) => {
          const on = m.id === "cash" || p.methods.includes(m.id);
          const acc = p.accounts[m.id];
          return (
            <li key={m.id} className={`rounded-2xl ring-1 transition-colors ${on ? "bg-white ring-black/[.08]" : "bg-[#faf8f9] ring-black/[.05]"}`}>
              <div className="flex items-center gap-3 px-3.5 py-2.5">
                <MethodMark id={m.id} size={36} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[14.5px] font-semibold leading-[1.5]">{m.label}</span>
                  <span className="block text-[12.5px] leading-[1.5] text-ink-dim">{m.id === "cash" ? "အမြဲ ဖွင့်ထား" : on ? "လက်ခံတယ်" : "မလက်ခံဘူး"}</span>
                </span>
                {m.id === "cash" ? null : (
                  <button type="button" role="switch" aria-checked={on} aria-label={`${m.label} လက်ခံမယ်`} onClick={() => toggle(m.id)} className="grid h-11 w-14 shrink-0 place-items-center">
                    <span aria-hidden className={`relative h-7 w-12 rounded-full transition-colors motion-reduce:transition-none ${on ? "bg-pink-600" : "bg-[#d9d4d6]"}`}>
                      <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-[left] motion-reduce:transition-none ${on ? "left-[22px]" : "left-0.5"}`} />
                    </span>
                  </button>
                )}
              </div>
              {on && m.id !== "cash" ? (
                <div className="grid gap-2 border-t border-black/[.05] px-3.5 py-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-[12px] font-semibold text-ink-dim">{m.id === "bank" ? "ဘဏ် အကောင့် နံပါတ်" : "ဖုန်း နံပါတ်"}</span>
                    <input
                      value={acc?.number ?? ""}
                      onChange={(e) => setAcc(m.id, "number", e.target.value)}
                      inputMode={m.id === "bank" ? "numeric" : "tel"}
                      autoComplete="off"
                      maxLength={40}
                      placeholder={m.id === "bank" ? "0123 4567 8901" : "09…"}
                      className={`num ${input} h-11`}
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[12px] font-semibold text-ink-dim">{m.id === "bank" ? "ဘဏ် · အကောင့် နာမည်" : "အကောင့် နာမည်"}</span>
                    <input
                      value={acc?.name ?? ""}
                      onChange={(e) => setAcc(m.id, "name", e.target.value)}
                      autoComplete="off"
                      maxLength={60}
                      placeholder={m.id === "bank" ? "KBZ · U Aung" : "U Aung"}
                      className={`${input} h-11`}
                    />
                  </label>
                  <p className="text-[12px] leading-[1.6] text-ink-dim sm:col-span-2">ငွေရှင်းတဲ့အခါ ဖောက်သည်ကို ပြဖို့ (မထည့်လည်း ရတယ်)</p>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>

      <fieldset className="mt-5 border-t border-black/[.06] pt-4">
        <legend className="mb-1 text-[14.5px] font-semibold">အကြွေး ပြန်ဆပ်ရမယ့် ရက်</legend>
        <p className="mb-2.5 text-[12.5px] leading-[1.6] text-ink-dim">ဒီရက် ကျော်ရင် ရက်လွန် အကြွေးလို့ ပြမယ်</p>
        <div className="grid grid-cols-4 gap-2 sm:inline-grid">
          {CREDIT_DAY_CHOICES.map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={p.creditDays === d}
              onClick={() => patch({ creditDays: d })}
              className="num h-11 whitespace-nowrap rounded-xl px-4 text-[14px] font-semibold ring-1 ring-black/10 aria-pressed:bg-pink-50 aria-pressed:text-pink-800 aria-pressed:ring-2 aria-pressed:ring-pink-500"
            >
              {d} ရက်
            </button>
          ))}
        </div>
      </fieldset>

      <SaveBar
        dirty={dirty}
        pending={save.pending}
        result={save.result}
        onSave={() =>
          save.run(async () => {
            const res = await savePayments(p);
            if (res.ok) setSaved(p);
            return res;
          })
        }
      />
    </Card>
  );
}
