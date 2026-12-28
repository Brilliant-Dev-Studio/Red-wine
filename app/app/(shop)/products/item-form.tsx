"use client";

import { useEffect, useId, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { Spinner } from "@/app/_components/ui/spinner";
import type { CatalogRow } from "@/lib/catalog-data";
import type { BusinessType, ItemKind, VariantOption } from "@/lib/db/schema";
import { EMPTY_LIBRARY, MAX_OPTIONS, MAX_VARIANTS, type OptionLibrary } from "@/lib/option-library";
import { useMoney } from "@/app/_components/money";
import type { Money } from "@/lib/currency";
import { PACK_SUGGESTIONS } from "@/lib/units";
import { PhotoPicker } from "../photo-picker";
import { deleteItem, saveItem, type Field, type ItemInput } from "./actions";

/* Add / edit sheet for a product or service. A right-side panel on tablets
   and up, full screen on phones. Fields follow the shop's business type:
   Live code up front for online shops, duration + commission for services,
   Size/colour variants for any product. */

/** Base units, grouped for the picker. Any other unit can be typed in. */
const UNIT_GROUPS: [string, string[]][] = [
  ["ရေတွက်", ["ခု", "လုံး", "ချောင်း", "ပြား", "ချပ်", "စုံ", "ဒါဇင်"]],
  ["အထုပ်အပိုး", ["ဘူး", "ဗူး", "ထုပ်", "ပုလင်း", "အိတ်", "ကတ်", "ပုံး", "ခွက်"]],
  ["အဝတ်အထည် / ဖိနပ်", ["ထည်", "ရံ", "ကိုက်", "မီတာ"]],
  ["အလေးချိန် / ပမာဏ", ["ကီလို", "ဂရမ်", "ပိဿာ", "ကျပ်သား", "ပြည်", "တင်း", "လီတာ"]],
];
const UNITS = UNIT_GROUPS.flatMap(([, list]) => list);
const DURATIONS = [15, 30, 45, 60, 90, 120];

/** "၁,၂၀၀" / "1,200" → 1200; empty → null. */
function num(s: string): number | null {
  const t = s.replace(/[၀-၉]/g, (d) => String(d.charCodeAt(0) - 0x1040)).replace(/[,\s]/g, "");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? Math.round(n) : NaN;
}
const str = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n));
/** Money in smallest units → editable text in whole units ("12.5" for 1250 cents). */
const moneyStr = (m: Money, n: number | null | undefined) => (n === null || n === undefined ? "" : String(n / m.scale));
/** Typed money ("၁,၂၀၀" / "12.50") → smallest units; empty → null; junk → NaN. */
function moneyNum(m: Money, s: string): number | null {
  const t = s.replace(/[၀-၉]/g, (d) => String(d.charCodeAt(0) - 0x1040)).replace(/[,\s]/g, "");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? m.of(n) : NaN;
}
/** Stock counts — not money. */
const fmtQty = (n: number) => new Intl.NumberFormat("en-US").format(n);
const key = (values: string[]) => values.join("|");

/** Option kinds to start a new product with, from its category (linked lists first, then what its other products use). Values are left to pick. */
function fillFor(lib: OptionLibrary, cat: string): VariantOption[] | null {
  const name = cat.trim();
  if (!name) return null;
  const kinds = lib.fill[name]?.length ? lib.fill[name].map((o) => o.name) : lib.kindsByCategory[name];
  return kinds?.length ? kinds.slice(0, MAX_OPTIONS).map((n) => ({ name: n, values: [] })) : null;
}

function combos(options: VariantOption[]): string[][] {
  return options.reduce<string[][]>((acc, o) => acc.flatMap((a) => o.values.map((v) => [...a, v])), [[]]).filter((c) => c.length === options.length && c.length > 0);
}

/** `off`: a combination the shop doesn't carry (not saved, not sold). */
type VRow = { id?: string; price: string; stock: string; barcode: string; off?: boolean };
const EMPTY_ROW: VRow = { price: "", stock: "", barcode: "" };

const input =
  "h-12 w-full rounded-xl bg-white px-3.5 text-[16px] ring-1 ring-black/10 outline-none transition-shadow placeholder:text-ink-dim/45 focus:ring-2 focus:ring-pink-400 aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-red-300 sm:text-[15px]";

export function ItemSheet({
  kind,
  businessType,
  item,
  copy = false,
  categories,
  library = EMPTY_LIBRARY,
  usedUnits = [],
  showCost = true,
  onClose,
}: {
  kind: ItemKind;
  businessType: BusinessType;
  item: CatalogRow | null;
  /** Start a new item prefilled from `item`. */
  copy?: boolean;
  categories: string[];
  /** Option kinds and values the shop uses (Size, အရောင်, Model …). */
  library?: OptionLibrary;
  /** Units this shop already uses, offered first. */
  usedUnits?: string[];
  /** Off for staff without "viewCost": no buying-cost field and no profit. */
  showCost?: boolean;
  onClose: () => void;
}) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const [round, setRound] = useState(0); // bumps to reset the form after "save & add another"
  const [sticky, setSticky] = useState({
    category: item?.category ?? "",
    unit: item?.unit ?? "ခု",
  });
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState("");
  const dirty = useRef(false);

  const close = () => {
    if (busy) return;
    if (dirty.current && !window.confirm("မသိမ်းရသေးပါ။ ပိတ်မှာ သေချာလား?")) return;
    onClose();
  };
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, []);

  const noun = kind === "product" ? "ကုန်ပစ္စည်း" : "ဝန်ဆောင်မှု";
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <button type="button" aria-label="ပိတ်မယ်" onClick={close} className="absolute inset-0 hidden bg-[#141012]/45 backdrop-blur-[2px] sm:block" />
      <div ref={panel} className="panel-in absolute inset-0 flex flex-col bg-[#faf8f9] sm:left-auto sm:w-[min(600px,92vw)] sm:shadow-[-30px_0_80px_-30px_rgba(28,4,16,.45)]">
        <div className="flex h-16 shrink-0 items-center gap-2 border-b border-black/[.06] bg-white px-3 sm:px-5">
          <button type="button" onClick={close} aria-label="ပိတ်မယ်" className="grid h-11 w-11 place-items-center rounded-xl text-ink-dim hover:bg-[#f6f4f5] hover:text-pink-950">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
          <h2 id={titleId} className="min-w-0 flex-1 truncate text-[17px]">
            {item && !copy ? `${noun} ပြင်မယ်` : copy ? `${noun} ကော်ပီ` : `${noun} အသစ်`}
          </h2>
          <p aria-live="polite" className="text-[13px] font-semibold text-emerald-700">
            {flash}
          </p>
        </div>
        <Form
          key={round}
          kind={kind}
          businessType={businessType}
          item={round === 0 ? item : null}
          copy={copy}
          categories={categories}
          library={library}
          usedUnits={usedUnits}
          showCost={showCost}
          sticky={sticky}
          onBusy={setBusy}
          onDirty={(v) => (dirty.current = v)}
          onSaved={(next, saved) => {
            dirty.current = false;
            if (next) {
              setSticky(saved);
              setRound((r) => r + 1);
              setFlash("သိမ်းပြီးပါပြီ ✓");
              setTimeout(() => setFlash(""), 2500);
              panel.current?.querySelector<HTMLElement>("#item-name")?.focus();
            } else onClose();
          }}
        />
      </div>
    </div>
  );
}

function Form({
  kind,
  businessType,
  item,
  copy,
  categories,
  library,
  usedUnits,
  showCost,
  sticky,
  onBusy,
  onDirty,
  onSaved,
}: {
  kind: ItemKind;
  businessType: BusinessType;
  item: CatalogRow | null;
  copy: boolean;
  categories: string[];
  library: OptionLibrary;
  usedUnits: string[];
  showCost: boolean;
  sticky: { category: string; unit: string };
  onBusy: (b: boolean) => void;
  onDirty: (d: boolean) => void;
  onSaved: (next: boolean, sticky: { category: string; unit: string }) => void;
}) {
  const m = useMoney();
  const product = kind === "product";
  const [f, setF] = useState({
    name: item ? (copy ? `${item.name} (ကော်ပီ)` : item.name) : "",
    category: item?.category ?? sticky.category,
    price: moneyStr(m, item?.price),
    cost: moneyStr(m, item?.cost ?? (item ? 0 : null)),
    wholesalePrice: moneyStr(m, item?.wholesalePrice),
    unit: item?.unit ?? sticky.unit,
    barcode: copy ? "" : (item?.barcode ?? ""),
    liveCode: copy ? "" : (item?.liveCode ?? ""),
    expiresOn: item?.expiresOn ?? "",
    stock: str(item?.stock ?? (item ? 0 : null)),
    lowStockAt: str(item?.lowStockAt ?? 5),
    durationMin: str(item?.durationMin),
    commissionPct: str(item?.commissionPct),
  });
  const shopUnits = useMemo(() => [...new Set(usedUnits)].filter((u) => u && !UNITS.includes(u)), [usedUnits]);
  const [init] = useState(() => (product && !item ? fillFor(library, sticky.category) : null));
  const [multi, setMulti] = useState(item ? item.options.length > 0 : !!init);
  const [options, setOptions] = useState<VariantOption[]>(item?.options ?? init ?? []);
  // True while the options are the ones filled in from the category (not edited yet).
  const [auto, setAuto] = useState(!!init);
  const [units, setUnits] = useState<URow[]>(() =>
    (item?.units ?? []).map((u) => ({
      id: copy ? undefined : u.id,
      name: u.name,
      factor: String(u.factor),
      price: moneyStr(m, u.price),
      barcode: copy ? "" : (u.barcode ?? ""),
    })),
  );
  const [vrows, setVrows] = useState<Record<string, VRow>>(() => {
    const out: Record<string, VRow> = {};
    // Combinations an existing item doesn't carry start switched off.
    if (item?.options.length) for (const c of combos(item.options)) out[key(c)] = { ...EMPTY_ROW, off: true };
    for (const v of item?.variants ?? []) out[key(v.values)] = { id: copy ? undefined : v.id, price: moneyStr(m, v.price), stock: String(v.stock), barcode: copy ? "" : (v.barcode ?? "") };
    return out;
  });
  const [error, setError] = useState<{ text: string; field?: Field } | null>(null);
  const [photo, setPhoto] = useState<File | null>();
  const [processing, setProcessing] = useState(false);
  const [pending, start] = useTransition();
  const [which, setWhich] = useState<"save" | "next" | "delete" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => {
    setF((p) => ({ ...p, [k]: e.target.value }));
    onDirty(true);
  };
  const hasVariants = product && multi;

  // Picking a category sets up variants like its other products, unless they were edited by hand.
  const onCategory = (value: string) => {
    setF((p) => ({ ...p, category: value }));
    onDirty(true);
    if (!product || item || (options.length && !auto)) return;
    const fill = fillFor(library, value);
    if (fill) {
      setOptions(fill);
      setMulti(true);
      setAuto(true);
    } else if (auto) {
      setOptions([]);
      setMulti(false);
      setAuto(false);
    }
  };
  const usedOptions = useMemo(() => options.filter((o) => o.values.length), [options]);
  const combosList = useMemo(() => combos(usedOptions), [usedOptions]);
  const liveCombos = combosList.filter((c) => !vrows[key(c)]?.off);
  const price = moneyNum(m, f.price);
  const cost = moneyNum(m, f.cost);
  // No profit without a buying cost: 0 cost would show a fake 100%.
  const hasCost = cost !== null && !Number.isNaN(cost) && cost > 0;
  const profit = price !== null && !Number.isNaN(price) && hasCost ? price - cost : null;
  const invalid = (field: Field) => (error?.field === field ? { "aria-invalid": true as const, "aria-describedby": "form-error" } : {});

  function submit(next: boolean) {
    if (processing || pending) return;
    if (hasVariants && !liveCombos.length) {
      setError({ text: "အမျိုးကွဲ ရွေးပါ — ① ဘာနဲ့ ကွဲလဲ၊ ② ဘယ်ဟာတွေ ရှိလဲ။ မကွဲရင် “တစ်မျိုးတည်း” ကို နှိပ်ပါ။", field: "variants" });
      document.getElementById("item-variants-section")?.scrollIntoView({ block: "start" });
      return;
    }
    if (hasVariants && liveCombos.length > MAX_VARIANTS) {
      setError({ text: `ရောင်းမယ့် အတွဲ ${MAX_VARIANTS} ထက် မများရပါ — မရှိတာတွေ ဖြုတ်ပါ။`, field: "variants" });
      return;
    }
    const n = (s: string) => {
      const v = num(s);
      return v === null || Number.isNaN(v) ? null : v;
    };
    const mn = (s: string) => {
      const v = moneyNum(m, s);
      return v === null || Number.isNaN(v) ? null : v;
    };
    // With variants the base price may be left empty: use the cheapest variant price.
    const variantPrices = hasVariants ? liveCombos.map((c) => mn(vrows[key(c)]?.price ?? "")).filter((x): x is number => x !== null) : [];
    const basePrice = moneyNum(m, f.price) ?? (variantPrices.length ? Math.min(...variantPrices) : NaN);
    const payload: ItemInput = {
      id: copy ? undefined : item?.id,
      kind,
      name: f.name,
      category: f.category,
      price: basePrice,
      cost: mn(f.cost) ?? 0,
      wholesalePrice: mn(f.wholesalePrice),
      unit: f.unit,
      barcode: f.barcode,
      liveCode: f.liveCode,
      expiresOn: f.expiresOn,
      stock: hasVariants ? null : (num(f.stock) ?? (product ? NaN : null)),
      lowStockAt: n(f.lowStockAt) ?? 5,
      durationMin: n(f.durationMin),
      commissionPct: n(f.commissionPct),
      options: hasVariants ? usedOptions : [],
      units: product
        ? units
            .filter((u) => u.name.trim() || u.factor || u.price)
            .map((u) => ({
              id: u.id,
              name: u.name,
              factor: num(u.factor) ?? NaN,
              price: moneyNum(m, u.price) ?? NaN,
              barcode: u.barcode,
            }))
            .map((u) => ({
              ...u,
              factor: Number.isNaN(u.factor) ? -1 : u.factor,
              price: Number.isNaN(u.price) ? -1 : u.price,
            }))
        : [],
      variants: hasVariants
        ? liveCombos.map((c) => {
            const r = vrows[key(c)];
            return {
              id: r?.id,
              values: c,
              price: mn(r?.price ?? "") === basePrice ? null : mn(r?.price ?? ""),
              stock: num(r?.stock ?? "") ?? 0,
              barcode: r?.barcode ?? "",
            };
          })
        : [],
    };
    if (Number.isNaN(payload.price)) payload.price = -1;
    if (payload.stock !== null && Number.isNaN(payload.stock)) payload.stock = -1;
    setWhich(next ? "next" : "save");
    setError(null);
    onBusy(true);
    start(async () => {
      const res = await saveItem(payload, photo).catch(() => ({ ok: false as const, error: "သိမ်းမရပါ။ ပြန်စမ်းပါ။", field: undefined }));
      onBusy(false);
      if (!res.ok) {
        setError({ text: res.error, field: res.field });
        document.getElementById(res.field ? `item-${res.field}` : "form-error")?.focus();
        return;
      }
      onSaved(next, { category: f.category, unit: f.unit });
    });
  }

  function remove() {
    if (!item) return;
    setWhich("delete");
    onBusy(true);
    start(async () => {
      await deleteItem(item.id);
      onBusy(false);
      onSaved(false, { category: f.category, unit: f.unit });
    });
  }

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        submit(false);
      }}
      noValidate
    >
      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6">
        {error ? (
          <p id="form-error" tabIndex={-1} role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-[14px] font-semibold text-red-700 outline-none">
            {error.text}
          </p>
        ) : null}

        {product && <PhotoPicker kind="products" initial={copy ? null : item?.imageUrl} disabled={pending || processing}
          onBusy={setProcessing} onChange={value => { setPhoto(value); onDirty(true); }} />}
        <Section title="အခြေခံ">
          <L label={product ? "ကုန်ပစ္စည်း နာမည်" : "ဝန်ဆောင်မှု နာမည်"} htmlFor="item-name" required>
            <input
              id="item-name"
              className={input}
              value={f.name}
              onChange={set("name")}
              autoFocus
              autoComplete="off"
              enterKeyHint="next"
              placeholder={product ? "ဥပမာ Coca-Cola 1.25L" : "ဥပမာ ဆံပင်ညှပ်"}
              {...invalid("name")}
            />
          </L>
          <div className={`grid gap-3 ${product ? "grid-cols-1 min-[420px]:grid-cols-[minmax(0,1fr)_7.5rem]" : ""}`}>
            <L label="အုပ်စု (Category)" htmlFor="item-category">
              <CatalogPicker kind="category" value={f.category} choices={categories} onChange={onCategory} />
            </L>
            {product ? (
              <L label="ယူနစ်" htmlFor="item-unit">
                <CatalogPicker
                  kind="unit"
                  value={f.unit}
                  choices={shopUnits}
                  onChange={(unit) => {
                    setF((p) => ({ ...p, unit }));
                    onDirty(true);
                  }}
                />
              </L>
            ) : null}
          </div>
          {product && businessType === "online" ? <LiveCode value={f.liveCode} onChange={set("liveCode")} /> : null}
        </Section>

        <Section title="ဈေးနှုန်း">
          <div className={`grid gap-3 ${showCost ? "grid-cols-2" : "grid-cols-1"}`}>
            <L label={hasVariants ? "ပုံမှန် ရောင်းဈေး" : "ရောင်းဈေး"} htmlFor="item-price" required={!hasVariants}>
              <MoneyField id="item-price" placeholder="ဥပမာ 2500" value={f.price} onChange={set("price")} {...invalid("price")} />
            </L>
            {showCost ? (
              <L label={product ? "ဝယ်ရင်းဈေး" : "ကုန်ကျစရိတ်"} htmlFor="item-cost">
                <MoneyField id="item-cost" value={f.cost} onChange={set("cost")} placeholder="ဥပမာ 1800" {...invalid("cost")} />
              </L>
            ) : null}
          </div>
          {showCost && profit === null && price && !Number.isNaN(price) && product ? (
            <p className="rounded-xl bg-[#faf8f9] px-3.5 py-2.5 text-[13px] leading-[1.6] text-ink-dim">ဝယ်ရင်းဈေး ထည့်ရင် အမြတ် တွက်ပြမယ်။</p>
          ) : null}
          {showCost && profit !== null ? (
            <p className={`flex flex-wrap items-center gap-x-2 rounded-xl px-3.5 py-2.5 text-[14px] font-semibold ${profit < 0 ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-800"}`}>
              {profit < 0 ? "အရှုံး" : "အမြတ်"} <span className="num">{m.fmt(Math.abs(profit))}</span> {m.unit}
              {price ? <span className="num font-medium opacity-80">· {Math.round((profit / price) * 100)}%</span> : null}
            </p>
          ) : null}
          {hasVariants ? <p className="text-[12.5px] leading-[1.6] text-ink-dim">အမျိုးကွဲ အားလုံး ဒီဈေးနဲ့ ရောင်းမယ်။ တစ်ခုခု ဈေးမတူရင် (ဥပမာ XL ပိုဈေးကြီး) အောက်က ③ မှာ အဲဒါကိုပဲ ပြင်ပါ။</p> : null}
        </Section>

        {product ? (
          <section id="item-variants-section" className="scroll-mt-4 space-y-3 rounded-2xl bg-white p-4 ring-1 ring-black/[.06]">
            <div>
              <h3 className="text-[15px]">အမျိုးကွဲ</h3>
              <p className="text-[12.5px] leading-[1.6] text-ink-dim">Size၊ အရောင်၊ Model၊ ml စတာ ကွဲပြီး stock သီးသန့် ရှိလား</p>
            </div>
            <div role="radiogroup" aria-label="အမျိုးကွဲ ရှိလား" className="grid grid-cols-2 gap-1 rounded-2xl bg-[#f6f4f5] p-1">
              {(
                [
                  [false, "တစ်မျိုးတည်း"],
                  [true, "အမျိုးကွဲ ရှိတယ်"],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={label}
                  type="button"
                  role="radio"
                  aria-checked={multi === val}
                  onClick={() => {
                    if (val && !options.length) {
                      const fill = fillFor(library, f.category);
                      if (fill) {
                        setOptions(fill);
                        setAuto(true);
                      }
                    }
                    setMulti(val);
                    onDirty(true);
                  }}
                  className={`h-11 whitespace-nowrap rounded-xl px-3 text-[14px] font-semibold transition-colors ${multi === val ? "bg-white text-pink-950 shadow-sm ring-1 ring-black/[.06]" : "text-ink-dim hover:text-pink-950"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {multi ? (
              <Variants
                library={library}
                options={options}
                setOptions={(o) => {
                  setOptions(o);
                  setAuto(false);
                  onDirty(true);
                }}
                combos={combosList}
                rows={vrows}
                setRows={(r) => {
                  setVrows(r);
                  onDirty(true);
                }}
                basePrice={f.price}
                invalid={error?.field === "variants"}
                unit={f.unit}
                auto={auto}
                category={f.category}
              />
            ) : null}
          </section>
        ) : null}

        {product ? (
          <Section title="Stock">
            {hasVariants ? (
              <L label="ဒီလောက်ကျရင် သတိပေး" htmlFor="item-low" hint="အမျိုးကွဲ တစ်ခုချင်းရဲ့ stock ကို အပေါ်က ဇယားမှာ ထည့်ပါ">
                <input id="item-low" className={`${input} max-w-[10rem]`} inputMode="numeric" value={f.lowStockAt} placeholder="ဥပမာ 5" onChange={set("lowStockAt")} />
              </L>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <L label={`လက်ကျန် (${f.unit})`} htmlFor="item-stock" required>
                    <input id="item-stock" className={input} inputMode="numeric" value={f.stock} onChange={set("stock")} placeholder="ဥပမာ 100" {...invalid("stock")} />
                  </L>
                  <L label="ဒီလောက်ကျရင် သတိပေး" htmlFor="item-low">
                    <input id="item-low" className={input} inputMode="numeric" value={f.lowStockAt} placeholder="ဥပမာ 5" onChange={set("lowStockAt")} />
                  </L>
                </div>
                <L label="Barcode" htmlFor="item-barcode" hint="Scanner နဲ့ ဖတ်ရင် ဒီမှာ တန်းဝင်ပါမယ်">
                  <input id="item-barcode" className={input} value={f.barcode} onChange={set("barcode")} autoComplete="off" placeholder="ဥပမာ 8851234567890" {...invalid("barcode")} />
                </L>
              </>
            )}
          </Section>
        ) : (
          <Section title="ဝန်ဆောင်မှု အချက်အလက်">
            <L label="ကြာချိန် (မိနစ်)" htmlFor="item-durationMin">
              <div className="flex flex-wrap gap-2">
                {DURATIONS.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    aria-pressed={f.durationMin === String(mins)}
                    onClick={() =>
                      set("durationMin")({
                        target: {
                          value: f.durationMin === String(mins) ? "" : String(mins),
                        },
                      })
                    }
                    className="num h-11 min-w-[3.25rem] rounded-xl bg-white px-3 text-[14px] font-semibold ring-1 ring-black/10 aria-pressed:bg-[#141012] aria-pressed:text-white aria-pressed:ring-[#141012]"
                  >
                    {mins}
                  </button>
                ))}
                <input
                  id="item-durationMin"
                  className={`${input} w-24`}
                  inputMode="numeric"
                  value={f.durationMin}
                  onChange={set("durationMin")}
                  placeholder="အခြား"
                  aria-label="ကြာချိန် မိနစ်"
                  {...invalid("durationMin")}
                />
              </div>
            </L>
            <L
              label="ဝန်ထမ်း Commission (%)"
              htmlFor="item-commissionPct"
              hint={price && num(f.commissionPct) ? `တစ်ကြိမ်ကို ${m.amt(Math.round(((num(f.commissionPct) || 0) * price) / 100))}` : undefined}
            >
              <input
                id="item-commissionPct"
                className={`${input} max-w-[10rem]`}
                inputMode="numeric"
                value={f.commissionPct}
                onChange={set("commissionPct")}
                placeholder="ဥပမာ 10"
                {...invalid("commissionPct")}
              />
            </L>
          </Section>
        )}

        {product ? (
          <Section
            title="ယူနစ်ကြီးများ"
            aside={
              <span className="text-[12.5px] text-ink-dim">
                ဥပမာ ကတ် = ၆ {f.unit}၊ ဖာ = ၂၄ {f.unit}
              </span>
            }
          >
            <Units
              rows={units}
              setRows={(r) => {
                setUnits(r);
                onDirty(true);
              }}
              base={f.unit}
              basePrice={moneyNum(m, f.price)}
              baseCost={showCost ? (moneyNum(m, f.cost) ?? 0) : 0}
              invalid={error?.field === "units"}
            />
          </Section>
        ) : null}

        {product ? (
          <details className="group rounded-2xl bg-white ring-1 ring-black/[.06]" open={!!(item?.wholesalePrice || item?.expiresOn || (businessType !== "online" && item?.liveCode))}>
            <summary className="flex h-14 cursor-pointer list-none items-center justify-between px-4 text-[14.5px] font-semibold [&::-webkit-details-marker]:hidden">
              နောက်ထပ် ရွေးစရာများ
              <svg viewBox="0 0 24 24" className="h-4 w-4 text-ink-dim transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <path d="M6 9l6 6 6-6" />
              </svg>
            </summary>
            <div className="space-y-4 border-t border-black/[.06] px-4 pb-4 pt-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <L label="လက်ကားဈေး" htmlFor="item-wholesale">
                  <MoneyField id="item-wholesale" value={f.wholesalePrice} onChange={set("wholesalePrice")} placeholder="ဥပမာ 2200" />
                </L>
                <L label="သက်တမ်းကုန်ရက်" htmlFor="item-expiresOn">
                  <input id="item-expiresOn" type="date" className={input} value={f.expiresOn} onChange={set("expiresOn")} {...invalid("expiresOn")} />
                </L>
              </div>
              {businessType !== "online" ? <LiveCode value={f.liveCode} onChange={set("liveCode")} /> : null}
            </div>
          </details>
        ) : null}
      </div>

      {/* footer */}
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-black/[.06] bg-white px-4 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:px-6">
        {item && !copy ? (
          confirmDelete ? (
            <span className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={remove}
                disabled={pending || processing}
                aria-busy={pending && which === "delete"}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-red-600 px-4 text-[14px] font-semibold text-white hover:bg-red-700 disabled:opacity-70"
              >
                {pending && which === "delete" ? <Spinner className="h-4 w-4" /> : null}
                ဖျက်မယ်
              </button>
              <button type="button" onClick={() => setConfirmDelete(false)} disabled={pending || processing} className="h-12 rounded-full px-3 text-[14px] font-semibold text-ink-dim hover:bg-[#f6f4f5]">
                မဖျက်တော့ဘူး
              </button>
            </span>
          ) : (
            <button type="button" onClick={() => setConfirmDelete(true)} disabled={pending || processing} className="h-12 rounded-full px-4 text-[14px] font-semibold text-red-700 hover:bg-red-50">
              ဖျက်မယ်
            </button>
          )
        ) : (
          <button
            type="button"
            onClick={() => submit(true)}
            disabled={pending || processing}
            aria-busy={pending && which === "next"}
            className="inline-flex h-12 items-center gap-2 rounded-full px-4 text-[14px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5] disabled:opacity-70"
          >
            {pending && which === "next" ? <Spinner className="h-4 w-4" /> : null}
            သိမ်းပြီး နောက်တစ်ခု
          </button>
        )}
        <button
          type="submit"
          disabled={pending || processing}
          aria-busy={pending && which === "save"}
          className="btn-primary ml-auto inline-flex h-12 min-w-[8.5rem] flex-1 items-center justify-center gap-2 rounded-full px-6 text-[15px] font-semibold disabled:cursor-wait disabled:opacity-80 sm:flex-none"
        >
          {pending && which === "save" ? <Spinner className="h-[18px] w-[18px]" /> : null}
          သိမ်းမယ်
        </button>
      </div>
    </form>
  );
}

/* ---------- pack units ---------- */

type URow = {
  id?: string;
  name: string;
  factor: string;
  price: string;
  barcode: string;
};

function Units({ rows, setRows, base, basePrice, baseCost, invalid }: { rows: URow[]; setRows: (r: URow[]) => void; base: string; basePrice: number | null; baseCost: number; invalid: boolean }) {
  const m = useMoney();
  const listId = useId();
  const patch = (i: number, p: Partial<URow>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const unused = PACK_SUGGESTIONS.filter((n) => n !== base && !rows.some((r) => r.name === n));
  return (
    <div id="item-units" tabIndex={-1} className={`space-y-3 rounded-2xl outline-none ${invalid ? "ring-2 ring-red-300 ring-offset-4" : ""}`}>
      <datalist id={listId}>
        {unused.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
      {rows.length === 0 ? (
        <p className="rounded-xl bg-[#faf8f9] px-4 py-3 text-[13.5px] text-ink-dim">
          {base} တစ်ခုချင်းပဲ ရောင်းရင် ထည့်စရာ မလိုပါ။ ကတ်၊ ဖာ နဲ့ပါ ရောင်းရင် ထည့်ပါ — stock ကို {base} နဲ့ပဲ အလိုလို နုတ်ပေးပါမယ်။
        </p>
      ) : null}
      {rows.map((r, i) => {
        const factor = num(r.factor);
        const price = moneyNum(m, r.price);
        const okF = factor !== null && !Number.isNaN(factor) && factor >= 2;
        const okP = price !== null && !Number.isNaN(price);
        const each = okF && okP ? Math.round(price / factor) : null;
        const profit = okF && okP && baseCost > 0 ? price - baseCost * factor : null;
        const saving = each !== null && basePrice ? basePrice - each : null;
        return (
          <div key={i} className="rounded-2xl bg-[#faf8f9] p-3 ring-1 ring-black/[.05]">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
              <L label="ယူနစ်" htmlFor={`unit-name-${i}`}>
                <input id={`unit-name-${i}`} className={`${input} h-11`} list={listId} value={r.name} onChange={(e) => patch(i, { name: e.target.value })} autoComplete="off" placeholder="ဥပမာ ဖာ" />
              </L>
              <div className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto">
                <L label={`${base} ဘယ်နှခု ပါလဲ`} htmlFor={`unit-factor-${i}`}>
                  <div className="relative">
                    <input id={`unit-factor-${i}`} className={`${input} h-11 pr-14`} inputMode="numeric" value={r.factor} onChange={(e) => patch(i, { factor: e.target.value })} placeholder="24" />
                    <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[13px] text-ink-dim">{base}</span>
                  </div>
                </L>
              </div>
              <button
                type="button"
                onClick={() => setRows(rows.filter((_, j) => j !== i))}
                aria-label={`${r.name || "ယူနစ်"} ဖယ်မယ်`}
                title="ဖယ်မယ်"
                className="grid h-11 w-11 place-items-center rounded-xl text-ink-dim hover:bg-red-50 hover:text-red-700"
              >
                <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
                </svg>
              </button>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <L label={`${r.name || "ယူနစ်"} ရောင်းဈေး`} htmlFor={`unit-price-${i}`}>
                <MoneyField id={`unit-price-${i}`} value={r.price} onChange={(e) => patch(i, { price: e.target.value })} placeholder={okF && basePrice ? moneyStr(m, basePrice * factor) : "0"} />
              </L>
              <L label="Barcode" htmlFor={`unit-barcode-${i}`}>
                <input id={`unit-barcode-${i}`} className={`${input} h-11`} value={r.barcode} onChange={(e) => patch(i, { barcode: e.target.value })} autoComplete="off" placeholder="မရှိ" />
              </L>
            </div>
            {each !== null ? (
              <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[12.5px] text-ink-dim">
                <span>
                  တစ်{base} <span className="num font-semibold text-pink-950">{m.fmt(each)}</span> {m.unit}
                  {saving ? (
                    <span className={saving > 0 ? "text-emerald-700" : "text-red-700"}>
                      {" "}
                      ({saving > 0 ? "−" : "+"}
                      <span className="num">{m.fmt(Math.abs(saving))}</span>)
                    </span>
                  ) : null}
                </span>
                {profit !== null ? (
                  <span className={profit < 0 ? "font-semibold text-red-700" : "text-emerald-700"}>
                    {profit < 0 ? "အရှုံး" : "အမြတ်"} <span className="num font-semibold">{m.fmt(Math.abs(profit))}</span>
                    {price ? <span className="num"> · {Math.round((profit / price) * 100)}%</span> : null}
                  </span>
                ) : null}
              </p>
            ) : null}
          </div>
        );
      })}
      {rows.length < 6 ? (
        <button
          type="button"
          onClick={() => setRows([...rows, { name: unused[0] ?? "", factor: "", price: "", barcode: "" }])}
          className="inline-flex h-11 items-center gap-2 rounded-full px-3 text-[14px] font-semibold text-pink-700 hover:bg-pink-50"
        >
          <span aria-hidden className="text-[18px] leading-none">
            +
          </span>{" "}
          ယူနစ်ကြီး ထည့်မယ်
        </button>
      ) : null}
    </div>
  );
}

/* ---------- variants ---------- */

/** Step ① kinds → ② values (tap chips) → ③ price / stock per combination,
   where combinations the shop doesn't carry can be switched off. */
function Variants({
  library,
  options,
  setOptions,
  combos,
  rows,
  setRows,
  basePrice,
  invalid,
  unit,
  auto,
  category,
}: {
  library: OptionLibrary;
  options: VariantOption[];
  setOptions: (o: VariantOption[]) => void;
  combos: string[][];
  rows: Record<string, VRow>;
  setRows: (r: Record<string, VRow>) => void;
  basePrice: string;
  invalid: boolean;
  unit: string;
  auto: boolean;
  category: string;
}) {
  const [newKind, setNewKind] = useState<string | null>(null);
  const kinds = [...new Set([...options.map((o) => o.name), ...library.kinds])];
  const full = options.length >= MAX_OPTIONS;

  const toggleKind = (k: string) => {
    if (options.some((o) => o.name === k)) setOptions(options.filter((o) => o.name !== k));
    else if (!full) setOptions([...options, { name: k, values: [] }]);
  };
  const addKind = () => {
    const k = (newKind ?? "").trim().slice(0, 30);
    if (k && !options.some((o) => o.name === k) && !full) setOptions([...options, { name: k, values: [] }]);
    setNewKind(null);
  };

  return (
    <div className="space-y-4">
      {auto && options.length ? (
        <p className="flex items-start gap-2 rounded-xl bg-sky-50 px-3.5 py-2.5 text-[13px] leading-[1.6] text-sky-900">
          <svg viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M12 3l1.8 4.6L18 9l-4.2 1.4L12 15l-1.8-4.6L6 9l4.2-1.4zM18 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" />
          </svg>
          <span>
            အုပ်စု “{category.trim()}” အတွက် <b>{options.map((o) => o.name).join(" + ")}</b> ကို ရွေးပေးထားတယ်။ အောက်မှာ ရှိတာတွေကို နှိပ်ပြီး ရွေးပါ။
          </span>
        </p>
      ) : null}

      <Step n={1} title="ဘာနဲ့ ကွဲလဲ" hint={`${MAX_OPTIONS} မျိုးအထိ`}>
        <div className="flex flex-wrap gap-2">
          {kinds.map((k) => {
            const on = options.some((o) => o.name === k);
            return (
              <button
                key={k}
                type="button"
                aria-pressed={on}
                disabled={!on && full}
                onClick={() => toggleKind(k)}
                className={`inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold transition-colors disabled:opacity-40 ${on ? "bg-pink-600 text-white" : "bg-white ring-1 ring-black/10 hover:bg-pink-50"}`}
              >
                {on ? <Check /> : null}
                {k}
              </button>
            );
          })}
          {newKind === null ? (
            <button
              type="button"
              disabled={full}
              onClick={() => setNewKind("")}
              className="inline-flex h-11 items-center gap-1 rounded-full border border-dashed border-black/20 px-4 text-[14px] font-semibold text-ink-dim hover:border-pink-300 hover:text-pink-800 disabled:opacity-40"
            >
              <span aria-hidden>+</span> အခြား
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <input
                autoFocus
                value={newKind}
                onChange={(e) => setNewKind(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addKind();
                  } else if (e.key === "Escape") {
                    e.stopPropagation();
                    setNewKind(null);
                  }
                }}
                onBlur={addKind}
                maxLength={30}
                aria-label="အမျိုးကွဲ နာမည်"
                placeholder="ဥပမာ Shade"
                className="h-11 w-36 rounded-full bg-white px-4 text-[16px] outline-none ring-2 ring-pink-400 sm:text-[14px]"
              />
            </span>
          )}
        </div>
      </Step>

      {options.length ? (
        <Step n={2} title="ဘယ်ဟာတွေ ရှိလဲ" hint="နှိပ်ပြီး ရွေးပါ">
          <div className="space-y-3">
            {options.map((o, i) => (
              <ValuePicker key={o.name} option={o} known={library.values[o.name] ?? []} onChange={(values) => setOptions(options.map((x, j) => (j === i ? { ...x, values } : x)))} />
            ))}
          </div>
        </Step>
      ) : null}

      {options.length ? (
        <Step n={3} title="ဈေး နဲ့ stock">
          {combos.length ? (
            <ComboTable combos={combos} rows={rows} setRows={setRows} basePrice={basePrice} invalid={invalid} unit={unit} grouped={options.filter((o) => o.values.length).length > 1} />
          ) : (
            <p className="rounded-xl bg-[#faf8f9] px-4 py-3 text-[13.5px] leading-[1.6] text-ink-dim">အပေါ်မှာ တန်ဖိုး ရွေးပါ (ဥပမာ S, M, L)။ ရွေးတာနဲ့ ဒီမှာ ပေါ်လာမယ်။</p>
          )}
        </Step>
      ) : null}
    </div>
  );
}

function Step({ n, title, hint, children }: { n: number; title: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-2 flex items-center gap-2 text-[14px] font-semibold">
        <span className="num grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#141012] text-[12px] text-white">{n}</span>
        {title}
        {hint ? <span className="text-[12.5px] font-medium text-ink-dim">· {hint}</span> : null}
      </p>
      {children}
    </div>
  );
}

function Check() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 12l5 5 9-10" />
    </svg>
  );
}

/** One option's values as tap-to-pick chips: values the shop has used before, plus new ones typed in. */
function ValuePicker({ option, known, onChange }: { option: VariantOption; known: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState("");
  const all = [...new Set([...known, ...option.values])];
  const order = (picked: Set<string>) => all.filter((v) => picked.has(v)).concat([...picked].filter((v) => !all.includes(v)));
  const toggle = (v: string) => {
    const next = new Set(option.values);
    if (next.has(v)) next.delete(v);
    else next.add(v);
    onChange(order(next));
  };
  const add = (raw: string) => {
    const parts = raw
      .split(/[,၊\n]/)
      .map((s) => s.trim().slice(0, 30))
      .filter(Boolean);
    if (parts.length) onChange([...new Set([...option.values, ...parts])]);
    setText("");
  };

  return (
    <div className="rounded-2xl bg-[#faf8f9] p-3 ring-1 ring-black/[.05]">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[14px] font-semibold">
          {option.name} <span className="num text-[12.5px] font-medium text-ink-dim">({option.values.length} ခု ရွေးထား)</span>
        </p>
        {all.length > 1 ? (
          <button type="button" onClick={() => onChange(option.values.length === all.length ? [] : all)} className="h-9 rounded-lg px-2.5 text-[13px] font-semibold text-pink-700 hover:bg-pink-50">
            {option.values.length === all.length ? "အကုန် ဖြုတ်" : "အကုန် ရွေး"}
          </button>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={`${option.name} တန်ဖိုးများ`}>
        {all.map((v) => {
          const on = option.values.includes(v);
          return (
            <button
              key={v}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(v)}
              className={`inline-flex h-10 min-w-[2.75rem] items-center justify-center gap-1 rounded-xl px-3 text-[14px] font-semibold transition-colors ${on ? "bg-pink-600 text-white" : "bg-white text-pink-950 ring-1 ring-black/10 hover:bg-pink-50"}`}
            >
              {v}
            </button>
          );
        })}
        <input
          value={text}
          onChange={(e) => (/[,၊]/.test(e.target.value) ? add(e.target.value) : setText(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add(text);
            }
          }}
          onBlur={() => text && add(text)}
          enterKeyHint="done"
          aria-label={`${option.name} အသစ် ထည့်မယ်`}
          placeholder="+ အသစ် ရိုက်ထည့်"
          className="h-10 w-36 rounded-xl border border-dashed border-black/20 bg-white px-3 text-[16px] outline-none placeholder:text-ink-dim/60 focus:border-transparent focus:ring-2 focus:ring-pink-400 sm:text-[14px]"
        />
      </div>
    </div>
  );
}

/** Price / stock / barcode per combination; grouped by the first option when there are two or more. */
function ComboTable({
  combos,
  rows,
  setRows,
  basePrice,
  invalid,
  unit,
  grouped,
}: {
  combos: string[][];
  rows: Record<string, VRow>;
  setRows: (r: Record<string, VRow>) => void;
  basePrice: string;
  invalid: boolean;
  unit: string;
  grouped: boolean;
}) {
  const m = useMoney();
  const [bulk, setBulk] = useState({ price: "", stock: "" });
  const isOn = (c: string[]) => !rows[key(c)]?.off;
  const on = combos.filter(isOn);
  const total = on.reduce((t, c) => t + (num(rows[key(c)]?.stock ?? "") || 0), 0);
  const update = (k: string, patch: Partial<VRow>) => setRows({ ...rows, [k]: { ...(rows[k] ?? EMPTY_ROW), ...patch } });
  const setOn = (list: string[][], value: boolean) => {
    const next = { ...rows };
    for (const c of list) next[key(c)] = { ...(next[key(c)] ?? EMPTY_ROW), off: !value };
    setRows(next);
  };

  const groups: [string | null, string[][]][] = [];
  if (grouped) {
    for (const c of combos) {
      const g = groups.find(([name]) => name === c[0]);
      if (g) g[1].push(c);
      else groups.push([c[0], [c]]);
    }
  } else groups.push([null, combos]);

  return (
    <div id="item-variants" tabIndex={-1} className={`overflow-hidden rounded-2xl bg-white outline-none ring-1 ${invalid ? "ring-2 ring-red-300" : "ring-black/[.06]"}`}>
      <div className="space-y-2 border-b border-black/[.06] bg-[#faf8f9] p-3">
        <p className="text-[13px] leading-[1.6] text-ink-dim">
          ရောင်းမယ့် <span className="num font-semibold text-pink-950">{on.length}</span>
          {on.length !== combos.length ? <span className="num"> / {combos.length}</span> : null} မျိုး · စုစုပေါင်း <span className="num font-semibold text-pink-950">{fmtQty(total)}</span> {unit}
          {on.length > MAX_VARIANTS ? <span className="font-semibold text-red-700"> · {MAX_VARIANTS} ထက် မများရ</span> : null}
          <span className="block text-[12.5px]">မရှိတဲ့ အတွဲကို ☐ ဖြုတ်ပါ — POS မှာ မပြတော့ဘူး</span>
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <input
            className={`${input} h-11 w-[7rem] flex-1`}
            inputMode={m.dec ? "decimal" : "numeric"}
            placeholder="ဈေး"
            aria-label="ရွေးထားတဲ့ အတွဲအားလုံးရဲ့ ဈေး"
            value={bulk.price}
            onChange={(e) => setBulk({ ...bulk, price: e.target.value })}
          />
          <input
            className={`${input} h-11 w-[6rem] flex-1`}
            inputMode="numeric"
            placeholder="Stock"
            aria-label="ရွေးထားတဲ့ အတွဲအားလုံးရဲ့ stock"
            value={bulk.stock}
            onChange={(e) => setBulk({ ...bulk, stock: e.target.value })}
          />
          <button
            type="button"
            disabled={!bulk.price && !bulk.stock}
            onClick={() => {
              const next = { ...rows };
              for (const c of on) next[key(c)] = { ...(next[key(c)] ?? EMPTY_ROW), ...(bulk.price ? { price: bulk.price } : {}), ...(bulk.stock ? { stock: bulk.stock } : {}) };
              setRows(next);
              setBulk({ price: "", stock: "" });
            }}
            className="h-11 whitespace-nowrap rounded-xl bg-[#141012] px-4 text-[13.5px] font-semibold text-white disabled:opacity-40"
          >
            အကုန် ထည့်မယ်
          </button>
        </div>
      </div>

      <div
        className={`grid grid-cols-[1fr_0.8fr_1.2fr] gap-2 border-b border-black/[.06] py-2 pl-[48px] pr-3 text-[12px] font-semibold text-ink-dim sm:grid-cols-[44px_minmax(0,1fr)_6.5rem_5rem_7.5rem] ${grouped ? "sm:pl-4" : "sm:pl-1"}`}
        aria-hidden
      >
        <span className="hidden sm:block" />
        <span className="hidden sm:block" />
        <span>ဈေး ({m.unit})</span>
        <span>Stock</span>
        <span>Barcode</span>
      </div>

      {groups.map(([name, list]) => {
        const count = list.filter(isOn).length;
        return (
          <div key={name ?? "all"} className="border-b border-black/[.06] last:border-b-0">
            {name !== null ? (
              <div className="flex items-center gap-1 bg-[#fdfbfc] px-1 py-1">
                <Box on={count === list.length} mixed={count > 0 && count < list.length} label={`${name} အကုန်`} onClick={() => setOn(list, count < list.length)} />
                <span className="min-w-0 flex-1 truncate text-[14.5px] font-bold">{name}</span>
                <span className="num pr-3 text-[12.5px] text-ink-dim">
                  {count}/{list.length}
                </span>
              </div>
            ) : null}
            <ul className="divide-y divide-black/[.04]">
              {list.map((c) => {
                const k = key(c);
                const r = rows[k] ?? EMPTY_ROW;
                const live = !r.off;
                const label = (name !== null ? c.slice(1) : c).join(" / ");
                const full = c.join(" / ");
                return (
                  <li
                    key={k}
                    className={`grid grid-cols-[44px_minmax(0,1fr)] items-center gap-x-1 gap-y-1.5 py-1.5 pr-3 sm:grid-cols-[44px_minmax(0,1fr)_6.5rem_5rem_7.5rem] sm:gap-x-2 ${name !== null ? "pl-4" : "pl-1"}`}
                  >
                    <Box on={live} label={full} onClick={() => update(k, { off: live })} />
                    <span className={`truncate text-[14px] font-semibold ${live ? "" : "text-ink-dim/60 line-through"}`}>{label}</span>
                    {live ? (
                      <div className="col-span-2 grid grid-cols-[1fr_0.8fr_1.2fr] gap-2 pl-[44px] sm:contents">
                        <input
                          className={`${input} h-11`}
                          inputMode={m.dec ? "decimal" : "numeric"}
                          aria-label={`${full} ဈေး`}
                          placeholder={moneyNum(m, basePrice) ? m.fmt(moneyNum(m, basePrice)!) : "ဈေး"}
                          value={r.price}
                          onChange={(e) => update(k, { price: e.target.value })}
                        />
                        <input className={`${input} h-11`} inputMode="numeric" aria-label={`${full} stock`} placeholder="0" value={r.stock} onChange={(e) => update(k, { stock: e.target.value })} />
                        <input
                          className={`${input} h-11`}
                          aria-label={`${full} barcode`}
                          placeholder="Barcode"
                          autoComplete="off"
                          value={r.barcode}
                          onChange={(e) => update(k, { barcode: e.target.value })}
                        />
                      </div>
                    ) : (
                      <span className="hidden text-[13px] text-ink-dim sm:col-span-3 sm:block">မရှိ</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

function Box({ on, mixed, label, onClick }: { on: boolean; mixed?: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" role="checkbox" aria-checked={mixed ? "mixed" : on} aria-label={label} onClick={onClick} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl hover:bg-pink-50">
      <span className={`grid h-[22px] w-[22px] place-items-center rounded-md text-white transition-colors ${on || mixed ? "bg-pink-600" : "bg-white ring-2 ring-black/20"}`}>
        {mixed ? <span className="h-0.5 w-2.5 rounded bg-white" /> : on ? <Check /> : null}
      </span>
    </button>
  );
}

export function TagInput({ values, label, onChange }: { values: string[]; label: string; onChange: (v: string[]) => void }) {
  const [text, setText] = useState("");
  const add = (raw: string) => {
    const parts = raw
      .split(/[,၊\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length) onChange([...new Set([...values, ...parts])]);
    setText("");
  };
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-xl bg-white p-1.5 ring-1 ring-black/10 focus-within:ring-2 focus-within:ring-pink-400">
      {values.map((v) => (
        <button
          key={v}
          type="button"
          onClick={() => onChange(values.filter((x) => x !== v))}
          aria-label={`${v} ဖယ်မယ်`}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-pink-50 px-3 text-[14px] font-semibold text-pink-800 hover:bg-pink-100"
        >
          {v}
          <span aria-hidden className="text-[16px] leading-none opacity-60">
            ×
          </span>
        </button>
      ))}
      <input
        value={text}
        onChange={(e) => (/[,၊]/.test(e.target.value) ? add(e.target.value) : setText(e.target.value))}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add(text);
          } else if (e.key === "Backspace" && !text && values.length) onChange(values.slice(0, -1));
        }}
        onBlur={() => text && add(text)}
        enterKeyHint="done"
        aria-label={`${label} တန်ဖိုး ထည့်မယ်`}
        placeholder={values.length ? "ထပ်ထည့်…" : "S, M, L — Enter နှိပ်ပါ"}
        className="h-10 min-w-[8rem] flex-1 bg-transparent px-2 text-[16px] outline-none placeholder:text-ink-dim/45 sm:text-[15px]"
      />
    </div>
  );
}

/** Shared searchable sheet for phones and dropdown for wider screens. */
function CatalogPicker({ kind, value, choices, onChange }: { kind: "category" | "unit"; value: string; choices: string[]; onChange: (u: string) => void }) {
  const category = kind === "category";
  const label = category ? "အုပ်စု" : "ယူနစ်";
  const limit = category ? 40 : 20;
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const panelId = useId();
  const btn = useRef<HTMLButtonElement>(null);
  const needle = q.trim();
  const available: [string, string[]][] = category
    ? [["ဆိုင်ရှိ အုပ်စုများ", choices]]
    : [...(choices.length ? [["ဒီဆိုင်က သုံးထားတာ", choices] as [string, string[]]] : []), ...UNIT_GROUPS];
  const groups = available
    .map(([g, list]): [string, string[]] => [g, list.filter((u) => u.toLowerCase().includes(needle.toLowerCase()))])
    .filter(([, list]) => list.length);
  const exact = groups.flatMap(([, list]) => list).find((u) => u.toLowerCase() === needle.toLowerCase());

  const close = () => {
    setOpen(false);
    setQ("");
    btn.current?.focus();
  };
  const pick = (u: string) => {
    onChange(u.slice(0, limit));
    close();
  };

  return (
    <div className="relative">
      <button
        ref={btn}
        id={category ? "item-category" : "item-unit"}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => open ? close() : setOpen(true)}
        className={`${input} flex items-center justify-between gap-1 text-left font-semibold`}
      >
        <span className="truncate">{value || (category ? "အုပ်စု ရွေးပါ" : "ခု")}</span>
        <svg
          viewBox="0 0 24 24"
          className={`h-4 w-4 shrink-0 text-ink-dim transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open ? (
        <>
          <button type="button" aria-label="ပိတ်မယ်" tabIndex={-1} onClick={close} className="fixed inset-0 z-40 bg-[#141012]/35 sm:bg-transparent" />
          <div
            id={panelId}
            role="dialog"
            aria-label={label + " ရွေးမယ်"}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.stopPropagation();
                close();
              }
            }}
            className={`fixed inset-x-0 bottom-0 z-50 flex max-h-[75svh] flex-col rounded-t-3xl bg-white shadow-[0_-20px_60px_-20px_rgba(28,4,16,.4)] sm:absolute sm:inset-x-auto sm:bottom-auto ${category ? "sm:left-0" : "sm:right-0"} sm:top-full sm:mt-2 sm:max-h-[420px] sm:w-[340px] sm:rounded-2xl sm:shadow-[0_20px_50px_-15px_rgba(28,4,16,.35)] sm:ring-1 sm:ring-black/[.08]`}
          >
            <div className="shrink-0 border-b border-black/[.06] p-3">
              <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-black/15 sm:hidden" aria-hidden />
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  e.preventDefault();
                  if (needle && !e.nativeEvent.isComposing) pick(exact ?? groups[0]?.[1][0] ?? needle);
                }}
                maxLength={limit}
                autoComplete="off"
                enterKeyHint="done"
                aria-label={label + " ရှာမယ် ဒါမှမဟုတ် အသစ် ရိုက်မယ်"}
                placeholder="ရှာမယ် / အသစ် ရိုက်မယ်"
                className="h-11 w-full rounded-xl bg-[#f6f4f5] px-3.5 text-[16px] outline-none ring-1 ring-transparent placeholder:text-ink-dim/55 focus:bg-white focus:ring-2 focus:ring-pink-400 sm:text-[14px]"
              />
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
              {category && !needle && (
                <button type="button" aria-pressed={!value} onClick={() => pick("")} className="min-h-11 rounded-xl bg-pink-50 px-4 font-semibold text-pink-800">
                  အုပ်စု မထားပါ
                </button>
              )}
              {needle && !exact ? (
                <button
                  type="button"
                  onClick={() => pick(needle)}
                  className="flex h-11 w-full items-center gap-2 rounded-xl bg-pink-50 px-3.5 text-left text-[14px] font-semibold text-pink-800 hover:bg-pink-100"
                >
                  <span aria-hidden className="text-[18px] leading-none">
                    +
                  </span>
                  <span className="truncate">“{needle}” ကို {label}အဖြစ် သုံးမယ်</span>
                </button>
              ) : null}
              {groups.map(([g, list]) => (
                <div key={g}>
                  <p className="mb-1.5 text-[12px] font-semibold text-ink-dim">{g}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {list.map((u) => {
                      const on = u === value;
                      return (
                        <button
                          key={u}
                          type="button"
                          aria-pressed={on}
                          onClick={() => pick(u)}
                          className={`min-h-11 max-w-full break-words rounded-full px-3.5 text-[14px] font-semibold transition-colors ${on ? "bg-pink-600 text-white" : "bg-[#f6f4f5] text-pink-950 hover:bg-pink-50"}`}
                        >
                          {u}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

/* ---------- bits ---------- */

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-black/[.06]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[15px]">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

function L({ label, htmlFor, required, hint, children }: { label: string; htmlFor: string; required?: boolean; hint?: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={htmlFor} className="mb-1.5 block text-[13.5px] font-semibold">
        {label}
        {required ? <span className="text-pink-600"> *</span> : null}
      </label>
      {children}
      {hint ? <p className="mt-1 text-[12.5px] text-ink-dim">{hint}</p> : null}
    </div>
  );
}

function MoneyField(props: { id: string; value: string; onChange: (e: { target: { value: string } }) => void; placeholder?: string; "aria-invalid"?: true; "aria-describedby"?: string }) {
  const m = useMoney();
  return (
    <div className="relative">
      <input {...props} className={`${input} pr-12`} inputMode={m.dec ? "decimal" : "numeric"} autoComplete="off" placeholder={props.placeholder ?? "0"} />
      <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[13px] text-ink-dim">{m.tag}</span>
    </div>
  );
}

function LiveCode({ value, onChange }: { value: string; onChange: (e: { target: { value: string } }) => void }) {
  return (
    <L label="Live code" htmlFor="item-liveCode" hint="Live ရောင်းချိန် customer က comment မှာ ဒီ code ရေးရင် ချက်ချင်း ရှာတွေ့ပါမယ်">
      <input id="item-liveCode" className={`${input} max-w-[12rem] uppercase`} value={value} onChange={onChange} autoComplete="off" placeholder="ဥပမာ A12" />
    </L>
  );
}
