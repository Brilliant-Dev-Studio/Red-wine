"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { ItemThumb } from "@/app/_components/ui/item-thumb";
import { Spinner } from "@/app/_components/ui/spinner";
import { MoneyText, useMoney } from "@/app/_components/money";
import { savePrices, type PriceEdit } from "./actions";

/** One editable line: an item, a variant with its own price, or a pack unit. */
export type PriceRow = {
  key: string;
  itemId: string;
  sub: string;
  name: string;
  detail: string;
  image: string | null;
  categoryId: string | null;
  unit: string;
  price: number;
  /** Buying cost; only on the item's own row (and only for people who may see costs). */
  cost: number | null;
  /** Base units in one of this line (pack units), else 1. */
  factor: number;
};

type Draft = { price?: number; cost?: number };
type Drafts = Record<string, Draft>;
type Dir = "up" | "down" | "set";

const toNum = (s: string) => Number(s.replace(/[၀-၉]/g, (d) => String(d.charCodeAt(0) - 0x1040)).replace(/\D/g, "")) || 0;
const roundTo = (n: number, step: number) => (step > 1 ? Math.round(n / step) * step : Math.round(n));

/** Put one value into a drafts map, dropping it again when it equals the saved value. */
function withDraft(d: Drafts, r: PriceRow, f: "price" | "cost", v: number): Drafts {
  const cur = { ...d[r.key], [f]: v };
  if (cur.price === r.price) delete cur.price;
  if (cur.cost === r.cost) delete cur.cost;
  const next = { ...d };
  if (cur.price === undefined && cur.cost === undefined) delete next[r.key];
  else next[r.key] = cur;
  return next;
}

/*
 * Price page, made for shop owners who are not computer people:
 *  - one product's price → tap the price box and type the new one, then "သိမ်းမယ်";
 *  - many products → tick them, "ဈေး တိုး / လျှော့ မယ်", answer up/down + how much,
 *    check the before → after list, save. Pack units follow (+100 a piece = +1,000 a pack of 10).
 */
export function PricesView({
  rows,
  itemCost,
  categories,
  showCost,
  initialCat,
  initialQ = "",
}: {
  rows: PriceRow[];
  itemCost: Record<string, number | null>;
  categories: { id: string; name: string }[];
  showCost: boolean;
  initialCat: string | null;
  initialQ?: string;
}) {
  const m = useMoney();
  const router = useRouter();
  const [q, setQ] = useState(initialQ);
  const [cat, setCat] = useState<string | null>(initialCat);
  const [onlyChanged, setOnlyChanged] = useState(false);
  const [costCols, setCostCols] = useState(false);
  const [drafts, setDrafts] = useState<Drafts>({});
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [bulkOpen, setBulkOpen] = useState(false);
  const [msg, setMsg] = useState<{ text: string; bad?: boolean; labels?: string } | null>(null);
  const [pending, start] = useTransition();

  const priceIn = (d: Drafts, r: PriceRow) => d[r.key]?.price ?? r.price;
  const costIn = (d: Drafts, r: PriceRow) => (r.cost === null ? null : (d[r.key]?.cost ?? r.cost));
  const changedIn = (d: Drafts) => rows.filter((r) => priceIn(d, r) !== r.price || (r.cost !== null && costIn(d, r) !== r.cost));
  const changed = changedIn(drafts);
  const withCost = showCost && costCols;

  // Unsaved prices: ask before the tab closes.
  useEffect(() => {
    if (!changed.length) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed.length]);

  const needle = q.trim().toLowerCase();
  const shown = useMemo(() => {
    const dirty = new Set(changedIn(drafts).map((r) => r.itemId));
    return rows.filter(
      (r) => (!cat || r.categoryId === cat) && (!needle || `${r.name} ${r.detail}`.toLowerCase().includes(needle)) && (!onlyChanged || dirty.has(r.itemId)),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, cat, needle, onlyChanged, drafts]);
  const shownItems = [...new Set(shown.map((r) => r.itemId))];
  const allPicked = shownItems.length > 0 && shownItems.every((i) => picked.has(i));
  const pickedRows = rows.filter((r) => picked.has(r.itemId));

  const toggle = (itemId: string) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(itemId)) n.delete(itemId);
      else n.add(itemId);
      return n;
    });
  const toggleAll = () =>
    setPicked((s) => {
      const n = new Set(s);
      for (const i of shownItems) {
        if (allPicked) n.delete(i);
        else n.add(i);
      }
      return n;
    });

  /** Save every changed line of `d`. */
  function commit(d: Drafts, done?: () => void) {
    const list = changedIn(d);
    if (pending || !list.length) return;
    setMsg(null);
    const edits: PriceEdit[] = list.map((r) => ({
      key: r.key,
      ...(priceIn(d, r) !== r.price ? { price: priceIn(d, r) } : {}),
      ...(r.cost !== null && costIn(d, r) !== r.cost ? { cost: costIn(d, r)! } : {}),
    }));
    const priced = list.filter((r) => priceIn(d, r) !== r.price).map((r) => `${r.itemId}:${r.sub}:1`);
    start(async () => {
      const res = await savePrices(edits);
      if (!res.ok) return setMsg({ text: res.error, bad: true });
      setDrafts({});
      setPicked(new Set());
      done?.();
      setMsg({
        text: `ဈေးနှုန်း ${edits.length} ခု သိမ်းပြီးပါပြီ။ အခုကစပြီး ဈေးအသစ်နဲ့ ရောင်းမယ်။`,
        labels: priced.length ? `/app/products/labels?items=${priced.slice(0, 100).join(",")}` : undefined,
      });
      router.refresh();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  const chip = (on: boolean) =>
    `h-11 shrink-0 whitespace-nowrap rounded-full px-4 text-[14px] font-semibold ring-1 transition-colors ${on ? "bg-pink-50 text-pink-800 ring-2 ring-pink-500" : "bg-white ring-black/10 hover:bg-[#f6f4f5]"}`;
  const cols = withCost ? "md:grid-cols-[2.75rem_minmax(0,1fr)_9.5rem_9.5rem_6rem]" : "md:grid-cols-[2.75rem_minmax(0,1fr)_10rem]";

  return (
    <div className="space-y-4 pb-6">
      {/* heading */}
      <div className="flex items-center gap-2.5">
        <Link
          href="/app/products"
          aria-label="ကုန်ပစ္စည်းများ သို့ ပြန်မယ်"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-ink-dim ring-1 ring-black/[.06] hover:text-pink-700"
        >
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M15 6l-6 6 6 6" />
          </svg>
        </Link>
        <h1 className="min-w-0 truncate text-[20px] leading-[1.5] sm:text-[22px]">ဈေးနှုန်း ပြင်မယ်</h1>
      </div>

      {/* how to — two plain ways */}
      <div className="grid gap-2 sm:grid-cols-2">
        <HowTo n="၁" title="တစ်ခုချင်း ပြင်မယ်" text="ဈေးကွက်ကို နှိပ်ပြီး ဈေးအသစ် ရိုက်ပါ။ ပြီးရင် အောက်က “သိမ်းမယ်” နှိပ်ပါ။" />
        <HowTo n="၂" title="အများကြီး တစ်ခါတည်း" text="ပစ္စည်းတွေကို ✓ ခြစ်ပါ။ “ဈေး တိုး / လျှော့ မယ်” နှိပ်ပြီး ဘယ်လောက် ဆိုတာ ရိုက်ပါ။" />
      </div>

      {msg ? (
        <div role={msg.bad ? "alert" : "status"} className={`flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3 text-[14px] leading-[1.6] ${msg.bad ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-900"}`}>
          <span className="min-w-0 flex-1">{msg.text}</span>
          {msg.labels ? (
            <Link href={msg.labels} className="inline-flex h-11 items-center whitespace-nowrap rounded-full bg-white px-4 font-semibold text-emerald-900 ring-1 ring-emerald-200 hover:bg-emerald-100">
              Label အသစ် ထုတ်မယ် →
            </Link>
          ) : null}
        </div>
      ) : null}

      {/* find */}
      <div className="space-y-2">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="ပစ္စည်းနာမည် ရှာမယ်…"
          aria-label="ပစ္စည်း ရှာမယ်"
          autoComplete="off"
          className="h-12 w-full rounded-2xl bg-white px-4 text-[16px] outline-none ring-1 ring-black/[.08] focus:ring-2 focus:ring-pink-400"
        />
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
          <button type="button" onClick={() => setCat(null)} className={chip(!cat)}>
            အားလုံး
          </button>
          {categories.map((c) => (
            <button key={c.id} type="button" onClick={() => setCat(cat === c.id ? null : c.id)} className={chip(cat === c.id)}>
              {c.name}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {changed.length ? (
            <button type="button" onClick={() => setOnlyChanged(!onlyChanged)} aria-pressed={onlyChanged} className={chip(onlyChanged)}>
              ပြင်ထားတာပဲ ကြည့်မယ် ({changed.length})
            </button>
          ) : null}
          {showCost ? (
            <button type="button" onClick={() => setCostCols(!costCols)} aria-pressed={costCols} className={chip(costCols)}>
              ဝယ်ရင်း / အမြတ် ပါ ပြမယ်
            </button>
          ) : null}
        </div>
      </div>

      {/* list */}
      <section aria-label="ဈေးနှုန်း စာရင်း" className="overflow-hidden rounded-3xl bg-white ring-1 ring-black/[.06]">
        <div className={`grid grid-cols-[2.75rem_minmax(0,1fr)] items-center gap-3 border-b border-black/[.06] bg-[#faf8f9] px-3 py-1.5 text-[12.5px] font-semibold text-ink-dim sm:px-4 ${cols}`}>
          <Check on={allPicked} onClick={toggleAll} label="ပြထားတာ အကုန် ရွေးမယ်" />
          <button type="button" onClick={toggleAll} className="h-11 text-left">
            {allPicked ? "ရွေးတာ အကုန် ဖြုတ်မယ်" : `အကုန် ရွေးမယ် (${shownItems.length})`}
          </button>
          <span className="hidden text-right md:block">ရောင်းဈေး</span>
          {withCost ? (
            <>
              <span className="hidden text-right md:block">ဝယ်ရင်း</span>
              <span className="hidden text-right md:block">အမြတ်</span>
            </>
          ) : null}
        </div>
        {shown.length ? (
          <ul className="divide-y divide-black/[.05]">
            {shown.slice(0, 300).map((r) => {
              const d = drafts;
              const p = priceIn(d, r);
              const base = d[`${r.itemId}:`]?.cost ?? itemCost[r.itemId];
              const c = base === null || base === undefined ? null : base * r.factor;
              const margin = c !== null && p ? Math.round(((p - c) / p) * 100) : null;
              const ch = p !== r.price || (r.cost !== null && costIn(d, r) !== r.cost);
              const on = picked.has(r.itemId);
              return (
                <li
                  key={r.key}
                  className={`grid grid-cols-[2.75rem_minmax(0,1fr)_8.5rem] items-center gap-x-3 gap-y-2 px-3 py-2.5 sm:grid-cols-[2.75rem_minmax(0,1fr)_10rem] sm:px-4 ${cols} ${ch ? "bg-amber-50/70" : on ? "bg-pink-50/50" : ""}`}
                >
                  {r.sub ? <span aria-hidden className="ml-auto h-6 w-3 rounded-bl-lg border-b-2 border-l-2 border-black/10" /> : <Check on={on} onClick={() => toggle(r.itemId)} label={`${r.name} ရွေးမယ်`} />}
                  <div className="flex min-w-0 items-center gap-3">
                    {r.sub ? null : <ItemThumb src={r.image} name={r.name} size={40} className="hidden rounded-xl sm:block" />}
                    <div className="min-w-0">
                      <p className={`truncate leading-[1.5] ${r.sub ? "text-[14px] text-ink-dim" : "text-[15px] font-semibold"}`}>{r.sub ? r.detail : r.name}</p>
                      <p className="truncate text-[12px] leading-[1.5] text-ink-dim">
                        {r.sub.startsWith("u") ? "ပါကင် ဈေး" : r.sub ? "အမျိုးအစား ဈေး" : `1 ${r.unit} ဈေး`}
                        {ch ? <span className="ml-1.5 rounded-full bg-amber-100 px-1.5 font-semibold text-amber-900">ပြင်ထား</span> : null}
                      </p>
                    </div>
                  </div>
                  <MoneyInput label={`${r.name} ${r.sub ? r.detail : ""} ရောင်းဈေး`} value={p} was={r.price} onChange={(v) => setDrafts((x) => withDraft(x, r, "price", v))} />
                  {withCost ? (
                    <div className="col-span-3 grid grid-cols-[minmax(0,1fr)_8.5rem] items-center gap-3 pl-14 sm:grid-cols-[minmax(0,1fr)_10rem] md:col-span-2 md:grid-cols-[9.5rem_6rem] md:pl-0">
                      {r.cost !== null ? (
                        <div className="flex items-center gap-2 md:block">
                          <span className="flex-1 text-right text-[12.5px] text-ink-dim md:hidden">ဝယ်ရင်း</span>
                          <div className="w-[8.5rem] sm:w-[10rem] md:w-auto">
                            <MoneyInput label={`${r.name} ဝယ်ရင်း`} value={costIn(d, r)!} was={r.cost} onChange={(v) => setDrafts((x) => withDraft(x, r, "cost", v))} />
                          </div>
                        </div>
                      ) : (
                        <p className="text-right text-[12.5px] leading-[1.5] text-ink-dim">
                          ဝယ်ရင်း <span className="num">{c !== null ? m.fmt(c) : "–"}</span>
                        </p>
                      )}
                      <p className={`text-right text-[13px] font-semibold ${margin === null ? "text-ink-dim" : margin < 0 ? "text-red-700" : "text-emerald-800"}`}>
                        <span className="mr-1 font-normal text-ink-dim md:hidden">အမြတ်</span>
                        {margin === null ? "–" : (
                          <>
                            <span className="num">{m.fmt(p - (c ?? 0))}</span> <span className="num text-[11.5px] font-normal">({margin}%)</span>
                          </>
                        )}
                      </p>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="px-6 py-12 text-center text-[14px] text-ink-dim">{onlyChanged ? "ပြင်ထားတာ မရှိသေးပါ။" : "ရှာတာ မတွေ့ပါ။"}</p>
        )}
        {shown.length > 300 ? <p className="border-t border-black/[.05] px-4 py-3 text-center text-[12.5px] text-ink-dim">ပထမ ၃၀၀ ခုပဲ ပြထားတယ် — နာမည်နဲ့ ရှာပါ။</p> : null}
      </section>

      {/* action bar: what is picked, what is not saved yet */}
      {picked.size || changed.length ? (
        <div className="sticky bottom-3 z-30 space-y-2 rounded-2xl bg-white/95 p-2.5 shadow-[0_12px_32px_-12px_rgba(20,16,18,.45)] ring-1 ring-black/[.08] backdrop-blur">
          {picked.size ? (
            <div className="flex flex-wrap items-center gap-2">
              <p className="min-w-0 flex-1 pl-1.5 text-[14px] leading-[1.5]">
                <span className="num font-bold text-pink-950">{picked.size}</span> ခု ရွေးထား
              </p>
              <button type="button" onClick={() => setPicked(new Set())} className="h-12 whitespace-nowrap rounded-full px-4 text-[14px] font-semibold text-ink-dim hover:bg-[#f6f4f5]">
                ဖြုတ်မယ်
              </button>
              <button type="button" onClick={() => setBulkOpen(true)} className="h-12 whitespace-nowrap rounded-full bg-[#141012] px-5 text-[15px] font-semibold text-white">
                ဈေး တိုး / လျှော့ မယ်
              </button>
            </div>
          ) : null}
          {changed.length ? (
            <div className={`flex flex-wrap items-center gap-2 ${picked.size ? "border-t border-black/[.06] pt-2" : ""}`}>
              <p className="min-w-0 flex-1 pl-1.5 text-[14px] leading-[1.5]">
                <span className="num font-bold text-amber-800">{changed.length}</span> ခု ပြင်ထား · <span className="text-ink-dim">မသိမ်းရသေး</span>
              </p>
              <button type="button" onClick={() => (setDrafts({}), setMsg(null))} disabled={pending} className="h-12 whitespace-nowrap rounded-full px-4 text-[14px] font-semibold text-ink-dim hover:bg-[#f6f4f5]">
                မပြင်တော့ဘူး
              </button>
              <button
                type="button"
                onClick={() => commit(drafts)}
                disabled={pending}
                aria-busy={pending}
                className="btn-primary inline-flex h-12 items-center gap-2 whitespace-nowrap rounded-full px-6 text-[15px] font-semibold disabled:cursor-wait disabled:opacity-80"
              >
                {pending ? <Spinner className="h-5 w-5" /> : null}
                သိမ်းမယ်
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {bulkOpen ? (
        <BulkSheet
          rows={pickedRows}
          showCost={showCost}
          drafts={drafts}
          pending={pending}
          error={msg?.bad ? msg.text : null}
          onClose={() => !pending && setBulkOpen(false)}
          onSave={(next) => commit(next, () => setBulkOpen(false))}
        />
      ) : null}
    </div>
  );
}

function HowTo({ n, title, text }: { n: string; title: string; text: string }) {
  return (
    <div className="flex gap-3 rounded-2xl bg-white p-3.5 ring-1 ring-black/[.06]">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-pink-100 text-[14px] font-bold text-pink-800" aria-hidden>
        {n}
      </span>
      <div className="min-w-0">
        <p className="text-[14.5px] font-semibold leading-[1.5]">{title}</p>
        <p className="text-[13px] leading-[1.6] text-ink-dim">{text}</p>
      </div>
    </div>
  );
}

function Check({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button type="button" role="checkbox" aria-checked={on} aria-label={label} onClick={onClick} className="grid h-11 w-11 place-items-center rounded-xl">
      <span className={`grid h-6 w-6 place-items-center rounded-md ring-2 transition-colors ${on ? "bg-pink-600 text-white ring-pink-600" : "bg-white ring-black/20"}`}>
        {on ? (
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        ) : null}
      </span>
    </button>
  );
}

/** Money input that shows the old value when it has been changed. */
function MoneyInput({ label, value, was, onChange }: { label: string; value: number; was: number; onChange: (v: number) => void }) {
  const m = useMoney();
  const changed = value !== was;
  return (
    <label className="block text-right">
      <MoneyText
        value={value}
        onValue={onChange}
        onFocus={(e) => e.currentTarget.select()}
        aria-label={label}
        className={`num h-12 w-full rounded-xl px-3 text-right text-[16px] font-semibold outline-none ring-1 focus:ring-2 focus:ring-pink-400 ${changed ? "bg-white ring-amber-400" : "bg-[#f6f4f5] ring-black/[.06]"}`}
      />
      {changed ? (
        <span className="mt-0.5 block text-[11.5px] leading-[1.5] text-ink-dim">
          အရင် <span className="num line-through">{m.fmt(was)}</span>
        </span>
      ) : null}
    </label>
  );
}

/** Step-by-step "raise / lower the price" for the ticked products. */
function BulkSheet({
  rows,
  showCost,
  drafts,
  pending,
  error,
  onClose,
  onSave,
}: {
  rows: PriceRow[];
  showCost: boolean;
  drafts: Drafts;
  pending: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (d: Drafts) => void;
}) {
  const m = useMoney();
  const [field, setField] = useState<"price" | "cost">("price");
  const [dir, setDir] = useState<Dir | null>(null);
  const [pct, setPct] = useState(false);
  const [amount, setAmount] = useState("");
  const [round, setRound] = useState(0);
  const usePct = pct && dir !== "set";
  // A percentage is a plain number; an amount is money in the shop's currency.
  const n = usePct ? toNum(amount) : m.parse(amount);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);

  const targets = rows.filter((r) => (field === "price" ? true : r.cost !== null));
  const cur = (r: PriceRow) => (field === "price" ? (drafts[r.key]?.price ?? r.price) : (drafts[r.key]?.cost ?? r.cost ?? 0));
  const calc = (r: PriceRow) => {
    const now = cur(r);
    const per = n * (field === "price" ? r.factor : 1);
    const v = dir === "set" ? per : usePct ? now * (1 + ((dir === "down" ? -1 : 1) * n) / 100) : now + (dir === "down" ? -1 : 1) * per;
    return Math.max(0, roundTo(v, round));
  };
  const ready = !!dir && n > 0;
  const preview = ready ? targets.map((r) => ({ r, from: cur(r), to: calc(r) })) : [];
  const moving = preview.filter((x) => x.from !== x.to);

  function save() {
    let d = drafts;
    for (const x of moving) d = withDraft(d, x.r, field, x.to);
    onSave(d);
  }

  const big = (on: boolean, tone: string) =>
    `flex h-16 flex-col items-center justify-center rounded-2xl text-[14.5px] font-semibold leading-[1.4] ring-1 transition-colors ${on ? `${tone} ring-2` : "bg-white ring-black/10 hover:bg-[#f6f4f5]"}`;
  const seg = (on: boolean) => `h-11 rounded-xl px-4 text-[14px] font-semibold ${on ? "bg-white shadow-sm" : "text-ink-dim"}`;
  const quick = usePct ? [5, 10, 15, 20] : m.quick;

  return (
    <div className="fixed inset-0 z-[55] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="bulk-title">
      <div className="fade-in absolute inset-0 bg-[#141012]/45 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div className="rise-in relative flex max-h-[94svh] w-full flex-col rounded-t-[28px] bg-white sm:max-w-[520px] sm:rounded-[28px]">
        <div className="flex items-center justify-between gap-3 border-b border-black/[.06] px-5 py-4">
          <h2 id="bulk-title" className="text-[17px] font-bold leading-[1.5]">
            ရွေးထားတဲ့ <span className="num">{new Set(rows.map((r) => r.itemId)).size}</span> ခု ဈေးပြောင်းမယ်
          </h2>
          <button type="button" onClick={onClose} disabled={pending} aria-label="ပိတ်မယ်" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-dim hover:bg-[#f4f1f2]">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {showCost ? (
            <div>
              <p className="mb-2 text-[14px] font-semibold leading-[1.5]">ဘယ်ဈေးကို ပြောင်းမလဲ?</p>
              <div role="radiogroup" className="inline-grid grid-cols-2 gap-1 rounded-2xl bg-[#f4f1f2] p-1">
                <button type="button" role="radio" aria-checked={field === "price"} onClick={() => setField("price")} className={seg(field === "price")}>
                  ရောင်းဈေး
                </button>
                <button type="button" role="radio" aria-checked={field === "cost"} onClick={() => setField("cost")} className={seg(field === "cost")}>
                  ဝယ်ရင်း
                </button>
              </div>
            </div>
          ) : null}

          <div>
            <p className="mb-2 text-[14px] font-semibold leading-[1.5]">ဈေး တက်တာလား၊ ကျတာလား?</p>
            <div role="radiogroup" className="grid grid-cols-3 gap-2">
              <button type="button" role="radio" aria-checked={dir === "up"} onClick={() => setDir("up")} className={big(dir === "up", "bg-red-50 text-red-800 ring-red-400")}>
                <span aria-hidden>▲</span>ဈေးတက်
              </button>
              <button type="button" role="radio" aria-checked={dir === "down"} onClick={() => setDir("down")} className={big(dir === "down", "bg-emerald-50 text-emerald-800 ring-emerald-500")}>
                <span aria-hidden>▼</span>ဈေးကျ
              </button>
              <button type="button" role="radio" aria-checked={dir === "set"} onClick={() => setDir("set")} className={big(dir === "set", "bg-pink-50 text-pink-800 ring-pink-500")}>
                <span aria-hidden>=</span>ဈေးတူ ထားမယ်
              </button>
            </div>
          </div>

          {dir ? (
            <div>
              <p className="mb-2 text-[14px] font-semibold leading-[1.5]">
                {dir === "set" ? "အကုန် ဘယ်ဈေး ထားမလဲ?" : dir === "up" ? "ဘယ်လောက် တက်လဲ?" : "ဘယ်လောက် ကျလဲ?"}
              </p>
              <div className="flex gap-2">
                <input
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  inputMode={usePct || !m.dec ? "numeric" : "decimal"}
                  autoFocus
                  placeholder={usePct ? "10" : m.fmt(m.of(m.quick[1]))}
                  aria-label={usePct ? "ရာခိုင်နှုန်း" : m.unit}
                  className="num h-12 min-w-0 flex-1 rounded-xl bg-[#f6f4f5] px-3 text-[18px] font-semibold outline-none focus:bg-white focus:ring-2 focus:ring-pink-400"
                />
                {dir !== "set" ? (
                  <div role="radiogroup" aria-label="ယူနစ်" className="grid shrink-0 grid-cols-2 gap-1 rounded-2xl bg-[#f4f1f2] p-1">
                    <button type="button" role="radio" aria-checked={!pct} onClick={() => setPct(false)} className={seg(!pct)}>
                      {m.unit}
                    </button>
                    <button type="button" role="radio" aria-checked={pct} onClick={() => setPct(true)} className={seg(pct)}>
                      %
                    </button>
                  </div>
                ) : (
                  <span className="grid place-items-center px-2 text-[14px] text-ink-dim">{m.unit}</span>
                )}
              </div>
              {dir !== "set" ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {quick.map((v) => (
                    <button key={v} type="button" onClick={() => setAmount(String(v))} className="num h-11 rounded-full bg-white px-4 text-[14px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5]">
                      {dir === "up" ? "+" : "−"}
                      {usePct ? `${v}%` : m.fmt(m.of(v))}
                    </button>
                  ))}
                </div>
              ) : null}
              {usePct ? (
                <label className="mt-3 flex items-center gap-2 text-[13.5px] leading-[1.5]">
                  <span className="text-ink-dim">အစွန်းကို ပိုင်းမယ်</span>
                  <select value={round} onChange={(e) => setRound(Number(e.target.value))} className="h-11 rounded-xl bg-[#f6f4f5] px-3 text-[16px] outline-none focus:ring-2 focus:ring-pink-400">
                    <option value={0}>မပိုင်း</option>
                    {m.steps.map((s) => (
                      <option key={s} value={m.of(s)}>
                        {m.amt(m.of(s))}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
            </div>
          ) : null}

          {ready ? (
            <div>
              <p className="mb-2 text-[14px] font-semibold leading-[1.5]">ဒီလို ပြောင်းမယ် — စစ်ကြည့်ပါ</p>
              <ul className="divide-y divide-black/[.05] overflow-hidden rounded-2xl bg-[#faf8f9] ring-1 ring-black/[.05]">
                {preview.slice(0, 60).map(({ r, from, to }) => (
                  <li key={r.key} className="flex items-center gap-3 px-3.5 py-2.5 text-[14px] leading-[1.5]">
                    <span className="min-w-0 flex-1 truncate">
                      {r.name}
                      {r.sub ? <span className="text-ink-dim"> · {r.detail}</span> : null}
                    </span>
                    <span className="num whitespace-nowrap text-ink-dim line-through">{m.fmt(from)}</span>
                    <span aria-hidden className="text-ink-dim">→</span>
                    <span className={`num whitespace-nowrap font-bold ${to > from ? "text-red-700" : to < from ? "text-emerald-700" : ""}`}>{m.fmt(to)}</span>
                  </li>
                ))}
              </ul>
              {preview.length > 60 ? <p className="mt-1.5 text-[12.5px] text-ink-dim">နောက်ထပ် {preview.length - 60} ခု ပါမယ်</p> : null}
              {field === "price" && !usePct && rows.some((r) => r.factor > 1) ? (
                <p className="mt-2 text-[12.5px] leading-[1.6] text-ink-dim">ပါကင် (ပုံး / ကတ်) ဈေးတွေက ထဲမှာ ပါတဲ့ အရေအတွက်နဲ့ မြှောက်ပြီး လိုက်ပြောင်းမယ်။</p>
              ) : null}
            </div>
          ) : null}
          {error ? (
            <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-[13.5px] text-red-800">
              {error}
            </p>
          ) : null}
        </div>

        <div className="flex gap-2 border-t border-black/[.06] px-5 py-4">
          <button type="button" onClick={onClose} disabled={pending} className="h-12 rounded-full px-5 text-[15px] font-semibold text-ink-dim hover:bg-[#f6f4f5]">
            မလုပ်တော့ဘူး
          </button>
          <button
            type="button"
            onClick={save}
            disabled={pending || !moving.length}
            aria-busy={pending}
            className="btn-primary inline-flex h-12 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-[15px] font-semibold disabled:opacity-50"
          >
            {pending ? <Spinner className="h-5 w-5" /> : null}
            {moving.length ? `${moving.length} ခု ပြောင်းပြီး သိမ်းမယ်` : "သိမ်းမယ်"}
          </button>
        </div>
      </div>
    </div>
  );
}
