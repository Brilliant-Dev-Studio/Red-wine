"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState, useTransition } from "react";
import { Spinner } from "@/app/_components/ui/spinner";
import { generateBarcodes, setBarcode } from "./actions";
import { LABEL_BASE_CSS, PriceLabel, STICKER_CSS } from "@/app/_components/print/price-label";
import { useMoney } from "@/app/_components/money";
import { ItemThumb } from "@/app/_components/ui/item-thumb";
import { Pagination } from "@/app/_components/ui/pagination";
import { usePaged } from "@/app/_components/ui/use-paged";
import { encodeBarcode } from "@/lib/barcode";
import { formatPicks, MAX_COPIES, MAX_LABELS, MAX_LINES, pickKey, STICKER_INFO, STICKER_SIZES, type LabelLine, type LabelPick, type StickerSize } from "@/lib/labels";

type Line = LabelLine & { image: string | null };
type Initial = { picks: LabelPick[]; size: StickerSize; price: boolean; shop: boolean; q: string };

const PAGE = 30;
const ANCHOR = "label-list";

/** Label picker: search products on the left, selection and settings on the right (below on phones). */
export function LabelsView({ lines, shopName, initial }: { lines: Line[]; shopName: string; initial: Initial }) {
  const m = useMoney();
  const id = useId();
  const [q, setQ] = useState(initial.q);
  const [codeFilter, setCodeFilter] = useState<"all" | "has" | "none">("all");
  const [editing, setEditing] = useState<string | null>(null);
  const [picks, setPicks] = useState<LabelPick[]>(initial.picks);
  const [size, setSize] = useState<StickerSize>(initial.size);
  const [showPrice, setShowPrice] = useState(initial.price);
  const [showShop, setShowShop] = useState(initial.shop);

  const byKey = useMemo(() => new Map(lines.map((l) => [l.key, l])), [lines]);
  const copiesOf = new Map(picks.map((p) => [pickKey(p), p.copies]));
  const total = picks.reduce((t, p) => t + p.copies, 0);
  const missing = picks.filter((p) => !byKey.get(pickKey(p))?.barcode?.trim());
  const noCode = picks.filter((p) => !encodeBarcode(byKey.get(pickKey(p))?.barcode)).length;
  const router = useRouter();
  const [making, startMaking] = useTransition();
  const [madeMsg, setMadeMsg] = useState<string | null>(null);
  const makeCodes = () => {
    if (making || !missing.length) return;
    setMadeMsg(null);
    startMaking(async () => {
      const res = await generateBarcodes(missing.map(pickKey));
      if (!res.ok) return setMadeMsg(res.error);
      setMadeMsg(`Barcode ${res.made} ခု ထုတ်ပြီး သိမ်းပြီးပါပြီ — POS မှာ scan ဖတ်လို့ ရပါပြီ။`);
      router.refresh();
    });
  };

  const needle = q.trim().toLowerCase();
  const found = lines.filter((l) => !needle || `${l.name} ${l.detail} ${l.barcode ?? ""}`.toLowerCase().includes(needle));
  const hasCode = (l: Line) => !!l.barcode?.trim();
  const counts = { all: found.length, has: found.filter(hasCode).length, none: found.filter((l) => !hasCode(l)).length };
  const shown = codeFilter === "all" ? found : found.filter((l) => hasCode(l) === (codeFilter === "has"));
  const paged = usePaged(shown, PAGE, `${needle}|${codeFilter}`);
  const missingShown = shown.filter((l) => !hasCode(l));
  const makeShown = () => {
    if (making || !missingShown.length) return;
    if (!window.confirm(`Barcode မရှိတဲ့ ${missingShown.length} ခုကို ဆိုင်တွင်းသုံး barcode ထုတ်ပြီး သိမ်းမလား?`)) return;
    setMadeMsg(null);
    startMaking(async () => {
      const res = await generateBarcodes(missingShown.map((l) => l.key));
      if (!res.ok) return setMadeMsg(res.error);
      setMadeMsg(`Barcode ${res.made} ခု ထုတ်ပြီး သိမ်းပြီးပါပြီ — POS မှာ scan ဖတ်လို့ ရပါပြီ။`);
      router.refresh();
    });
  };

  const setCopies = (l: { itemId: string; sub: string }, n: number) => {
    const key = pickKey(l);
    const copies = Math.max(0, Math.min(MAX_COPIES, Math.floor(n) || 0));
    setPicks((ps) => {
      if (!ps.some((p) => pickKey(p) === key)) return copies && ps.length < MAX_LINES ? [...ps, { itemId: l.itemId, sub: l.sub, copies }] : ps;
      return copies ? ps.map((p) => (pickKey(p) === key ? { ...p, copies } : p)) : ps.filter((p) => pickKey(p) !== key);
    });
  };
  const addAll = () =>
    setPicks((ps) => {
      const have = new Set(ps.map(pickKey));
      const more = shown.filter((l) => !have.has(l.key)).map((l) => ({ itemId: l.itemId, sub: l.sub, copies: 1 }));
      return [...ps, ...more].slice(0, MAX_LINES);
    });

  const over = total > MAX_LABELS;
  const canPrint = total > 0 && !over;
  const printHref = `/app/print/labels?items=${formatPicks(picks)}&size=${size}&price=${showPrice ? 1 : 0}&shop=${showShop ? 1 : 0}`;
  const previewLine = byKey.get(picks[0] ? pickKey(picks[0]) : "") ?? lines[0];

  const printBtn = (cls: string) =>
    canPrint ? (
      <Link href={printHref} className={`btn-primary inline-flex h-12 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold ${cls}`}>
        <PrintIcon />
        Print <span className="num">({total})</span>
      </Link>
    ) : (
      <button type="button" disabled className={`inline-flex h-12 cursor-not-allowed items-center justify-center gap-2 rounded-full bg-black/[.06] px-5 text-[15px] font-semibold text-ink-dim ${cls}`}>
        <PrintIcon />
        Print
      </button>
    );

  return (
    <div className="space-y-4 pb-24 md:pb-0">
      <style>{`${LABEL_BASE_CSS}\n.pl-prev { ${STICKER_CSS[size].vars} }`}</style>

      {/* heading: back + title on one row */}
      <div className="flex items-center gap-2.5">
        <Link
          href="/app/products"
          aria-label="ကုန်ပစ္စည်းများ သို့ ပြန်မယ်"
          title="ကုန်ပစ္စည်းများ"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-ink-dim ring-1 ring-black/[.06] hover:text-pink-700"
        >
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M15 6l-6 6 6 6" />
          </svg>
        </Link>
        <div className="min-w-0">
          <h1 className="truncate text-[20px] leading-[1.5] sm:text-[22px]">ဈေးနှုန်း / Barcode Label</h1>
          <p className="truncate text-[13px] leading-[1.5] text-ink-dim">ပစ္စည်း ရွေး၊ ဘယ်နှစ်ခု ထုတ်မလဲ ထည့်ပြီး Print နှိပ်ပါ။</p>
        </div>
      </div>

      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_320px] lg:grid-cols-[minmax(0,1fr)_380px]">
        {/* product list */}
        <section id={ANCHOR} aria-label="ပစ္စည်း စာရင်း" className="scroll-mt-24 space-y-3 rounded-3xl bg-white p-3 ring-1 ring-black/[.06] sm:p-4">
          <div className="relative">
            <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-dim/60" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            <label htmlFor={`${id}-q`} className="sr-only">
              ရှာမယ်
            </label>
            <input
              id={`${id}-q`}
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              autoComplete="off"
              placeholder="နာမည်၊ barcode နဲ့ ရှာမယ်…"
              className="h-12 w-full rounded-2xl bg-[#f6f4f5] pl-10 pr-3 text-[16px] outline-none ring-1 ring-black/[.04] placeholder:text-ink-dim/55 focus:bg-white focus:ring-2 focus:ring-pink-400"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div role="radiogroup" aria-label="Barcode နဲ့ စစ်မယ်" className="grid grid-cols-3 gap-1 rounded-2xl bg-[#f4f1f2] p-1">
              {(
                [
                  ["all", "အားလုံး"],
                  ["has", "Barcode ရှိ"],
                  ["none", "Barcode မရှိ"],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={codeFilter === k}
                  onClick={() => setCodeFilter(k)}
                  className={`flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-[13.5px] font-semibold transition-colors sm:px-3.5 ${codeFilter === k ? "bg-white text-[#141012] shadow-sm" : "text-ink-dim hover:text-pink-950"}`}
                >
                  {label}
                  <span className={`num rounded-full px-1.5 text-[12px] ${k === "none" && counts.none ? "bg-amber-100 text-amber-900" : "bg-black/[.05]"}`}>{counts[k]}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={addAll}
              disabled={!shown.length || picks.length >= MAX_LINES}
              className="inline-flex min-h-11 items-center rounded-full px-3 text-[14px] font-semibold text-pink-700 hover:bg-pink-50 disabled:cursor-not-allowed disabled:text-ink-dim/60 disabled:hover:bg-transparent"
            >
              <span className="whitespace-nowrap">တွေ့တာ အကုန်ထည့် ({shown.length})</span>
            </button>
          </div>

          {missingShown.length ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-amber-50 px-3.5 py-2.5 ring-1 ring-amber-200/70">
              <p className="min-w-0 flex-1 text-[13px] leading-[1.6] text-amber-900">
                Barcode မရှိတာ <span className="num font-semibold">{missingShown.length}</span> ခု — တစ်ခုချင်း “+ Barcode” နှိပ်ပြီး scan / ရိုက်ထည့်ပါ၊ ဒါမှမဟုတ် အကုန် တစ်ခါတည်း ထုတ်ပါ။
              </p>
              <button
                type="button"
                onClick={makeShown}
                disabled={making}
                aria-busy={making}
                className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full bg-white px-4 text-[13.5px] font-semibold text-amber-900 ring-1 ring-amber-300 hover:bg-amber-100 disabled:cursor-wait disabled:opacity-70"
              >
                {making ? <Spinner className="h-4 w-4" /> : null}
                အကုန် Barcode ထုတ်မယ် (<span className="num">{missingShown.length}</span>)
              </button>
            </div>
          ) : null}
          {madeMsg ? (
            <p role="status" className="rounded-2xl bg-emerald-50 px-3.5 py-2.5 text-[13px] leading-[1.6] text-emerald-800">
              {madeMsg}
            </p>
          ) : null}

          {shown.length ? (
            <>
              <ul className="divide-y divide-black/[.05]">
                {paged.items.map((l) => {
                  const n = copiesOf.get(l.key) ?? 0;
                  return (
                    <li key={l.key} className={`py-2.5 ${n ? "-mx-2 rounded-2xl bg-pink-50/60 px-2" : ""}`}>
                      <div className="flex items-center gap-3">
                      <ItemThumb src={l.image} name={l.name} size={40} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14.5px] font-semibold leading-[1.5]">
                          {l.name}
                          {l.detail ? <span className="font-normal text-ink-dim"> · {l.detail}</span> : null}
                        </p>
                        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] leading-[1.6] text-ink-dim">
                          <span className="num font-semibold text-pink-950">{m.amt(l.price)}</span>
                          {hasCode(l) ? (
                            <CodeChip code={l.barcode} />
                          ) : (
                            <button
                              type="button"
                              onClick={() => setEditing(editing === l.key ? null : l.key)}
                              aria-expanded={editing === l.key}
                              className="-my-2.5 inline-flex h-11 items-center gap-1 whitespace-nowrap rounded-full px-1 text-[12.5px] font-semibold"
                            >
                              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-800 ring-1 ring-amber-200">+ Barcode ထည့်မယ်</span>
                            </button>
                          )}
                        </p>
                      </div>
                      {n ? (
                        <Stepper value={n} onChange={(v) => setCopies(l, v)} label={l.name} />
                      ) : (
                        <button
                          type="button"
                          onClick={() => setCopies(l, 1)}
                          disabled={picks.length >= MAX_LINES}
                          aria-label={`${l.name}${l.detail ? ` ${l.detail}` : ""} ထည့်မယ်`}
                          className="inline-flex h-11 shrink-0 items-center gap-1 rounded-full px-4 text-[14px] font-semibold text-pink-700 ring-1 ring-pink-200 hover:bg-pink-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <span aria-hidden className="text-[18px] leading-none">
                            +
                          </span>
                          <span className="whitespace-nowrap">ထည့်</span>
                        </button>
                      )}
                      </div>
                      {editing === l.key ? (
                        <CodeEditor
                          lineKey={l.key}
                          name={`${l.name}${l.detail ? ` · ${l.detail}` : ""}`}
                          onDone={(msg) => {
                            setEditing(null);
                            setMadeMsg(msg);
                            router.refresh();
                          }}
                          onCancel={() => setEditing(null)}
                        />
                      ) : null}
                    </li>
                  );
                })}
              </ul>
              <Pagination page={paged.page} pages={paged.pages} total={shown.length} size={PAGE} onChange={paged.setPage} anchorId={ANCHOR} />
            </>
          ) : (
            <p className="py-10 text-center text-[14px] leading-[1.6] text-ink-dim">{lines.length ? "ရှာတာ မတွေ့ပါ။" : "ကုန်ပစ္စည်း မရှိသေးပါ။"}</p>
          )}
        </section>

        {/* settings + selection */}
        <div className="space-y-4 md:sticky md:top-24 md:max-h-[calc(100svh-7rem)] md:overflow-y-auto md:overscroll-contain md:rounded-3xl md:pb-1 [scrollbar-width:thin]">
          {/* md+: print always at the top of the panel, no scrolling down for it */}
          <div className="sticky top-0 z-10 hidden items-center gap-3 rounded-3xl bg-white p-3 pl-4 shadow-[0_8px_20px_-16px_rgba(20,16,18,.5)] ring-1 ring-black/[.06] md:flex">
            <p className="min-w-0 flex-1 text-[13px] leading-[1.5] text-ink-dim">
              <span className="block whitespace-nowrap">
                <span className="num font-bold text-pink-950">{picks.length}</span> မျိုး ·{" "}
                <span className={`num font-bold ${over ? "text-red-700" : "text-pink-950"}`}>{total}</span> ခု
              </span>
              <span className="num block whitespace-nowrap">{STICKER_INFO[size].label}</span>
            </p>
            {printBtn("shrink-0")}
          </div>
          <section aria-labelledby={`${id}-size`} className="space-y-3 rounded-3xl bg-white p-4 ring-1 ring-black/[.06]">
            <h2 id={`${id}-size`} className="text-[15px] font-semibold">
              Label အရွယ်
            </h2>
            <div role="radiogroup" aria-labelledby={`${id}-size`} className="grid grid-cols-2 gap-2">
              {STICKER_SIZES.map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={s === size}
                  onClick={() => setSize(s)}
                  className={`min-h-11 rounded-2xl px-3 py-2 text-left ring-1 transition-colors ${s === size ? "bg-pink-50 ring-2 ring-pink-500" : "ring-black/10 hover:bg-[#f6f4f5]"}`}
                >
                  <span className="num block text-[14.5px] font-semibold">{STICKER_INFO[s].label}</span>
                  <span className="block text-[11.5px] leading-[1.5] text-ink-dim">{STICKER_INFO[s].hint}</span>
                </button>
              ))}
            </div>
            <div className="grid gap-1">
              <Toggle checked={showPrice} onChange={setShowPrice} label="ဈေးနှုန်း ပြမယ်" />
              <Toggle checked={showShop} onChange={setShowShop} label={`ဆိုင်နာမည် ပြမယ် (${shopName})`} />
            </div>
            {previewLine ? (
              <div className="rounded-2xl bg-[#ece8e6] p-3">
                <p className="mb-2 text-[12px] font-semibold text-ink-dim">နမူနာ</p>
                <div className="pl-prev flex justify-center overflow-hidden" aria-hidden>
                  <div className="shadow-[0_4px_12px_rgba(20,16,18,.18)]" style={{ zoom: size === "a4" ? 1.15 : 1.45 }}>
                    <PriceLabel data={previewLine} shop={showShop ? shopName : null} showPrice={showPrice} m={m} />
                  </div>
                </div>
              </div>
            ) : null}
          </section>

          <section aria-labelledby={`${id}-sel`} className="space-y-3 rounded-3xl bg-white p-4 ring-1 ring-black/[.06]">
            <div className="flex items-center justify-between gap-2">
              <h2 id={`${id}-sel`} className="text-[15px] font-semibold">
                ရွေးထားတာ <span className="num text-ink-dim">{picks.length}</span>
              </h2>
              {picks.length ? (
                <button type="button" onClick={() => setPicks([])} className="-mr-2 inline-flex h-11 items-center rounded-full px-3 text-[13.5px] font-semibold text-ink-dim hover:text-red-700">
                  အကုန်ဖယ်
                </button>
              ) : null}
            </div>
            {picks.length ? (
              <ul className="max-h-[min(50vh,420px)] divide-y divide-black/[.05] overflow-y-auto">
                {picks.map((p) => {
                  const l = byKey.get(pickKey(p));
                  if (!l) return null;
                  return (
                    <li key={l.key} className="py-2">
                      <div className="flex items-start gap-2">
                        <p className="min-w-0 flex-1 text-[13.5px] font-semibold leading-[1.5]">
                          {l.name}
                          {l.detail ? <span className="font-normal text-ink-dim"> · {l.detail}</span> : null}
                        </p>
                        <button type="button" onClick={() => setCopies(l, 0)} aria-label={`${l.name} ဖယ်မယ်`} className="-mr-1.5 -mt-1.5 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-dim hover:bg-red-50 hover:text-red-700">
                          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                            <path d="M6 6l12 12M18 6L6 18" />
                          </svg>
                        </button>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                        <CodeChip code={l.barcode} />
                        <div className="flex items-center gap-1">
                          {l.stock && l.stock > 0 && l.stock !== p.copies ? (
                            <button type="button" onClick={() => setCopies(l, l.stock!)} className="inline-flex h-11 items-center rounded-full px-2.5 text-[12.5px] font-semibold text-pink-700 hover:bg-pink-50" title="လက်ကျန် အရေအတွက်အတိုင်း">
                              <span className="whitespace-nowrap">
                                Stock <span className="num">{Math.min(l.stock, MAX_COPIES)}</span>
                              </span>
                            </button>
                          ) : null}
                          <Stepper value={p.copies} onChange={(v) => setCopies(l, v)} label={l.name} />
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="rounded-2xl bg-[#f6f4f5] px-4 py-6 text-center text-[13.5px] leading-[1.6] text-ink-dim">ဘယ်ဘက်က ပစ္စည်းတွေမှာ “ထည့်” နှိပ်ပါ။</p>
            )}

            {missing.length ? (
              <div className="space-y-2 rounded-2xl bg-amber-50 px-3.5 py-3 text-[12.5px] leading-[1.6] text-amber-900">
                <p>
                  Barcode မရှိတာ <span className="num">{missing.length}</span> မျိုး — ဆိုင်တွင်းသုံး barcode (2… နဲ့ စတဲ့ EAN-13) ထုတ်ပြီး ပစ္စည်းမှာ သိမ်းပေးမယ်။ ပြီးရင် POS မှာ scan ဖတ်လို့ ရမယ်။
                </p>
                <button
                  type="button"
                  onClick={makeCodes}
                  disabled={making}
                  aria-busy={making}
                  className="btn-primary inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-[14px] font-semibold disabled:cursor-wait disabled:opacity-80"
                >
                  {making ? <Spinner className="h-4 w-4" /> : null}
                  Barcode ထုတ်ပေးမယ် (<span className="num">{missing.length}</span>)
                </button>
              </div>
            ) : noCode ? (
              <p className="rounded-2xl bg-amber-50 px-3.5 py-2.5 text-[12.5px] leading-[1.6] text-amber-900">Barcode ဖတ်မရတာ {noCode} မျိုး — ဈေးနှုန်း label ပဲ ထွက်မယ်။</p>
            ) : null}

            {over ? (
              <p role="alert" className="rounded-2xl bg-red-50 px-3.5 py-2.5 text-[12.5px] leading-[1.6] text-red-800">
                တစ်ခါ Print ရင် label <span className="num">{MAX_LABELS}</span> ခုထိပဲ ရပါတယ်။ အရေအတွက် လျှော့ပါ။
              </p>
            ) : null}
            {picks.length >= MAX_LINES ? <p className="text-[12.5px] leading-[1.6] text-ink-dim">တစ်ခါမှာ <span className="num">{MAX_LINES}</span> မျိုးထိ ရွေးလို့ရပါတယ်။</p> : null}

            <div className="flex items-center justify-between gap-3 border-t border-black/[.06] pt-3 text-[14px]">
              <span className="text-ink-dim">Label စုစုပေါင်း</span>
              <span className={`num text-[17px] font-bold ${over ? "text-red-700" : "text-pink-950"}`}>{total}</span>
            </div>
          </section>
        </div>
      </div>

      {/* phones: print stays in reach */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-black/[.06] bg-white/95 px-3 py-2.5 backdrop-blur md:hidden">
        <div className="flex items-center gap-3">
          <p className="min-w-0 flex-1 text-[13px] leading-[1.5] text-ink-dim">
            <span className="whitespace-nowrap">
              <span className="num font-bold text-pink-950">{picks.length}</span> မျိုး · <span className="num font-bold text-pink-950">{total}</span> ခု
            </span>
            <span className="block whitespace-nowrap">{STICKER_INFO[size].label}</span>
          </p>
          {printBtn("flex-1")}
        </div>
      </div>
    </div>
  );
}

/** Scan or type a barcode for one line, or let the shop make one. */
function CodeEditor({ lineKey, name, onDone, onCancel }: { lineKey: string; name: string; onDone: (msg: string) => void; onCancel: () => void }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"save" | "auto" | null>(null);
  const [pending, start] = useTransition();
  const run = (how: "save" | "auto") => {
    if (pending) return;
    if (how === "save" && !code.trim()) return setError("Barcode scan ဖတ်ပါ / ရိုက်ထည့်ပါ။");
    setError(null);
    setBusy(how);
    start(async () => {
      const res = await setBarcode(lineKey, how === "auto" ? "" : code);
      setBusy(null);
      if (!res.ok) return setError(res.error);
      onDone(`${name} — barcode ${res.code} သိမ်းပြီး`);
    });
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run("save");
      }}
      className="mt-2 space-y-2 rounded-2xl bg-white p-3 ring-1 ring-amber-200"
    >
      <label className="block">
        <span className="mb-1 block text-[12.5px] font-semibold text-ink-dim">Barcode (scanner နဲ့ ဖတ် / ရိုက်ထည့်)</span>
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && onCancel()}
          autoFocus
          autoComplete="off"
          inputMode="text"
          enterKeyHint="done"
          maxLength={40}
          placeholder="ဥပမာ 8851234567890"
          className="num h-12 w-full rounded-xl bg-[#f6f4f5] px-3 text-[16px] outline-none focus:bg-white focus:ring-2 focus:ring-pink-400"
        />
      </label>
      {error ? (
        <p role="alert" className="text-[13px] font-medium text-red-700">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={pending}
          aria-busy={busy === "save"}
          className="btn-primary inline-flex h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-[14px] font-semibold disabled:opacity-70"
        >
          {busy === "save" ? <Spinner className="h-4 w-4" /> : null}
          သိမ်းမယ်
        </button>
        <button
          type="button"
          onClick={() => run("auto")}
          disabled={pending}
          aria-busy={busy === "auto"}
          className="inline-flex h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-[14px] font-semibold text-pink-700 ring-1 ring-pink-200 hover:bg-pink-50 disabled:opacity-70"
        >
          {busy === "auto" ? <Spinner className="h-4 w-4" /> : null}
          အလိုအလျောက် ထုတ်မယ်
        </button>
        <button type="button" onClick={onCancel} disabled={pending} className="h-11 rounded-full px-3 text-[13.5px] font-semibold text-ink-dim hover:bg-[#f6f4f5]">
          မလုပ်တော့ဘူး
        </button>
      </div>
    </form>
  );
}

function CodeChip({ code }: { code: string | null }) {
  const ok = !!encodeBarcode(code);
  if (ok) return <span className="num rounded-full bg-[#f6f4f5] px-2 py-0.5 text-[12px] text-ink-dim">{code}</span>;
  return <span className="whitespace-nowrap rounded-full bg-amber-50 px-2 py-0.5 text-[12px] font-semibold text-amber-800">{code ? "barcode ဖတ်မရ" : "barcode မရှိ"}</span>;
}

function Stepper({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  const btn = "grid h-11 w-11 place-items-center rounded-full text-[20px] font-semibold leading-none text-pink-800 ring-1 ring-black/10 hover:bg-pink-50 disabled:opacity-40";
  return (
    <div className="flex shrink-0 items-center gap-1" role="group" aria-label={`${label} အရေအတွက်`}>
      <button type="button" onClick={() => onChange(value - 1)} aria-label="တစ်ခု လျှော့" className={btn}>
        −
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={0}
        max={MAX_COPIES}
        value={value}
        onChange={(e) => Number(e.target.value) >= 1 && onChange(Number(e.target.value))}
        onFocus={(e) => e.target.select()}
        aria-label="အရေအတွက်"
        className="num h-11 w-14 rounded-xl bg-[#f6f4f5] text-center text-[16px] font-semibold outline-none focus:bg-white focus:ring-2 focus:ring-pink-400 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
      />
      <button type="button" onClick={() => onChange(value + 1)} disabled={value >= MAX_COPIES} aria-label="တစ်ခု တိုး" className={btn}>
        +
      </button>
    </div>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-1 text-[14px] leading-[1.5]">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-[18px] w-[18px] shrink-0 accent-pink-600" />
      <span className="min-w-0">{label}</span>
    </label>
  );
}

function PrintIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M7 8V3h10v5M7 17H5a2 2 0 01-2-2v-5a2 2 0 012-2h14a2 2 0 012 2v5a2 2 0 01-2 2h-2M7 14h10v7H7z" />
    </svg>
  );
}
