"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { Icon3D } from "@/app/_components/ui/icon-3d";
import { ItemThumb } from "@/app/_components/ui/item-thumb";
import { Pagination } from "@/app/_components/ui/pagination";
import { Spinner } from "@/app/_components/ui/spinner";
import { usePaged } from "@/app/_components/ui/use-paged";
import type { StockReason } from "@/lib/db/schema";
import type { StockRow } from "@/lib/inventory-data";
import { MoneyText, useMoney } from "@/app/_components/money";
import { stockBreakdown } from "@/lib/units";
import { adjustStock } from "./actions";
import { MODE_REASONS, REASONS, type StockMode } from "./reasons";

const PAGE = 25;
type Status = "all" | "low" | "out";
type Sort = "name" | "low-first" | "value";

const state = (r: StockRow): "in" | "low" | "out" => (r.stock <= 0 ? "out" : r.stock <= r.lowAt ? "low" : "in");
/** Stock counts — not money. */
const fmtQty = (n: number) => new Intl.NumberFormat("en-US").format(n);
const toNum = (s: string) => Number(s.replace(/[၀-၉]/g, (d) => String(d.charCodeAt(0) - 0x1040)).replace(/\D/g, "")) || 0;

/** showCost off: values use the selling price and the buying-cost field is hidden (rows arrive with cost 0). */
export function StockView({ rows, showCost = true }: { rows: StockRow[]; showCost?: boolean }) {
  const m = useMoney();
  const worth = (r: StockRow) => Math.max(0, r.stock) * (showCost ? r.cost : r.price);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<Status>("all");
  const [sort, setSort] = useState<Sort>("low-first");
  const [sheet, setSheet] = useState<{ row: StockRow; mode: StockMode } | null>(null);

  const counts = { all: rows.length, low: rows.filter((r) => state(r) === "low").length, out: rows.filter((r) => state(r) === "out").length };

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = rows.filter(
      (r) =>
        (status === "all" || state(r) === status) &&
        (!needle || r.name.toLowerCase().includes(needle) || (r.variant ?? "").toLowerCase().includes(needle) || (r.category ?? "").toLowerCase().includes(needle)),
    );
    const rank = { out: 0, low: 1, in: 2 };
    return [...list].sort(
      sort === "name"
        ? (a, b) => a.name.localeCompare(b.name)
        : sort === "value"
          ? (a, b) => Math.max(0, b.stock) * (showCost ? b.cost : b.price) - Math.max(0, a.stock) * (showCost ? a.cost : a.price)
          : (a, b) => rank[state(a)] - rank[state(b)] || a.stock - b.stock,
    );
  }, [rows, q, status, sort, showCost]);
  const paged = usePaged(shown, PAGE, `${q}|${status}|${sort}`);

  if (rows.length === 0) {
    return (
      <div className="grid place-items-center rounded-3xl bg-white px-6 py-14 text-center ring-1 ring-black/[.06]">
        <Icon3D name="package" size={56} />
        <h2 className="mt-3 text-[18px]">ကုန်ပစ္စည်း မရှိသေးပါ</h2>
        <p className="mt-1 max-w-sm text-[14px] leading-[1.6] text-ink-dim">ပစ္စည်း ထည့်ပြီးရင် လက်ကျန်ကို ဒီမှာ စီမံလို့ရပါတယ်။</p>
        <Link href="/app/products" className="btn-primary mt-5 inline-flex h-12 items-center rounded-full px-6 text-[15px] font-semibold">
          ပစ္စည်း ထည့်မယ်
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* toolbar */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">ပစ္စည်း ရှာမယ်</span>
          <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-dim/60" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
            <path d="M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-3.5-3.5" />
          </svg>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ပစ္စည်း၊ variant၊ အုပ်စု…"
            autoComplete="off"
            enterKeyHint="search"
            className="h-12 w-full rounded-2xl bg-white pl-11 pr-4 text-[16px] outline-none ring-1 ring-black/[.08] placeholder:text-ink-dim/60 focus:ring-2 focus:ring-pink-400"
          />
        </label>
        <div className="flex gap-2">
          <div role="tablist" aria-label="အခြေအနေ" className="grid flex-1 grid-cols-3 gap-1 rounded-2xl bg-white p-1 ring-1 ring-black/[.07] lg:flex-none">
            {(
              [
                ["all", "အားလုံး"],
                ["low", "နည်းနေ"],
                ["out", "ကုန်ပြီ"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={status === id}
                onClick={() => setStatus(id)}
                className="flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-[13.5px] font-semibold text-ink-dim transition-colors aria-selected:bg-[#141012] aria-selected:text-white"
              >
                {label}
                <span className="num text-[11.5px] opacity-70">{counts[id]}</span>
              </button>
            ))}
          </div>
          <label className="relative shrink-0">
            <span className="sr-only">စီရန်</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className="h-12 appearance-none rounded-2xl bg-white pl-3.5 pr-9 text-[15px] font-semibold outline-none ring-1 ring-black/[.08] focus:ring-2 focus:ring-pink-400"
            >
              <option value="low-first">နည်းတာ အရင်</option>
              <option value="name">နာမည်</option>
              <option value="value">တန်ဖိုး များတာ</option>
            </select>
            <svg viewBox="0 0 24 24" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-dim" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M6 9l6 6 6-6" />
            </svg>
          </label>
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="rounded-3xl bg-white p-8 text-center text-[14.5px] text-ink-dim ring-1 ring-black/[.06]">ကိုက်တဲ့ ပစ္စည်း မရှိပါ။</p>
      ) : (
        <>
          {/* phone */}
          <ul className="space-y-2.5 md:hidden">
            {paged.items.map((r) => (
              <li key={r.key} className="rounded-2xl bg-white p-3 ring-1 ring-black/[.06]">
                <div className="flex items-center gap-3">
                  <ItemThumb src={r.imageUrl} name={r.name} size={48} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold leading-[1.5]">{r.name}</p>
                    <p className="truncate text-[12.5px] leading-[1.5] text-ink-dim">{r.variant ?? r.category ?? r.unit}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="num text-[16px] font-bold leading-[1.5]">
                      {fmtQty(r.stock)} <span className="text-[11.5px] font-medium text-ink-dim">{r.unit}</span>
                    </p>
                    <Dot r={r} />
                  </div>
                </div>
                <Level r={r} className="mt-2.5" />
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setSheet({ row: r, mode: "in" })} className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-emerald-50 text-[14px] font-semibold text-emerald-800 hover:bg-emerald-100">
                    <Svg d="M12 5v14M5 12h14" />
                    ကုန်ဝင်
                  </button>
                  <button type="button" onClick={() => setSheet({ row: r, mode: "out" })} className="flex h-11 items-center justify-center gap-1.5 rounded-xl text-[14px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5]">
                    <Svg d="M4 7h10M4 12h16M4 17h7M17 4l3 3-3 3" />
                    ချိန်ညှိ
                  </button>
                </div>
              </li>
            ))}
          </ul>

          {/* md+ */}
          <div className="hidden rounded-3xl bg-white ring-1 ring-black/[.06] md:block">
            <table className="w-full table-fixed text-left">
              <thead className="text-[12px] font-semibold text-ink-dim">
                <tr className="border-b border-black/[.06] [&>th]:bg-[#faf8f9] [&>th]:py-3 [&>th:first-child]:rounded-tl-3xl [&>th:last-child]:rounded-tr-3xl">
                  <th scope="col" className="w-12 pl-5 pr-1 text-right">
                    #
                  </th>
                  <th scope="col" className="px-4">
                    ပစ္စည်း
                  </th>
                  <th scope="col" className="w-36 px-4 text-right">
                    လက်ကျန်
                  </th>
                  <th scope="col" className="hidden w-40 px-4 lg:table-cell">
                    အခြေအနေ
                  </th>
                  <th scope="col" className="hidden w-36 px-4 text-right xl:table-cell">
                    {showCost ? "တန်ဖိုး" : "ရောင်းဈေး တန်ဖိုး"}
                  </th>
                  <th scope="col" className="w-[13.5rem] pl-2 pr-5 text-right">
                    <span className="sr-only">လုပ်ဆောင်ချက်</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[.05]">
                {paged.items.map((r, i) => {
                  const sub = stockBreakdown(r.stock, r.unit, r.units);
                  return (
                    <tr key={r.key} className="hover:bg-[#fcf8fa] [&:last-child>td:first-child]:rounded-bl-3xl [&:last-child>td:last-child]:rounded-br-3xl">
                      <td className="num py-3 pl-5 pr-1 text-right align-middle text-[12.5px] text-ink-dim">{paged.offset + i + 1}</td>
                      <td className="px-4 py-3 align-middle">
                        <div className="flex items-center gap-3">
                          <ItemThumb src={r.imageUrl} name={r.name} size={44} />
                          <div className="min-w-0">
                            <Link href={`/app/products/${r.itemId}`} className="block truncate text-[14.5px] font-semibold leading-[1.5] hover:text-pink-700 hover:underline">
                              {r.name}
                            </Link>
                            <p className="truncate text-[12px] leading-[1.5] text-ink-dim">{[r.variant, r.category].filter(Boolean).join(" · ") || r.unit}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right align-middle">
                        <p className="num whitespace-nowrap text-[15px] font-bold leading-[1.5]">
                          {fmtQty(r.stock)} <span className="text-[11.5px] font-medium text-ink-dim">{r.unit}</span>
                        </p>
                        <p className="num truncate text-[11.5px] leading-[1.5] text-ink-dim">{sub ? `= ${sub}` : `သတိပေး ≤ ${r.lowAt}`}</p>
                      </td>
                      <td className="hidden px-4 py-3 align-middle lg:table-cell">
                        <Dot r={r} />
                        <Level r={r} className="mt-1" />
                      </td>
                      <td className="hidden px-4 py-3 text-right align-middle xl:table-cell">
                        <p className="num whitespace-nowrap text-[14.5px] font-semibold leading-[1.5]">{m.fmt(worth(r))}</p>
                        <p className="num whitespace-nowrap text-[11.5px] leading-[1.5] text-ink-dim">
                          {showCost ? "ဝယ်" : "ရောင်း"} {m.fmt(showCost ? r.cost : r.price)}
                        </p>
                      </td>
                      <td className="py-3 pl-2 pr-5 align-middle">
                        <div className="flex justify-end gap-1.5">
                          <button type="button" onClick={() => setSheet({ row: r, mode: "in" })} className="flex h-11 items-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-50 px-3.5 text-[13.5px] font-semibold text-emerald-800 hover:bg-emerald-100">
                            <Svg d="M12 5v14M5 12h14" />
                            ကုန်ဝင်
                          </button>
                          <button type="button" onClick={() => setSheet({ row: r, mode: "out" })} className="flex h-11 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-[13.5px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5]">
                            ချိန်ညှိ
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <Pagination page={paged.page} pages={paged.pages} total={shown.length} size={PAGE} onChange={paged.setPage} anchorId="inventory-top" noun="မျိုး" />
        </>
      )}

      {sheet ? <AdjustSheet key={sheet.row.key} row={sheet.row} initialMode={sheet.mode} canCost={showCost} onClose={() => setSheet(null)} /> : null}
    </div>
  );
}

/* ---------- row bits ---------- */

function Dot({ r }: { r: StockRow }) {
  const [dot, text, label] = { in: ["bg-emerald-500", "text-emerald-700", "လက်ကျန်ရှိ"], low: ["bg-amber-500", "text-amber-700", "နည်းနေပြီ"], out: ["bg-red-500", "text-red-600", "ကုန်ပြီ"] }[state(r)];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-[12px] font-semibold leading-[1.5] ${text}`}>
      <span aria-hidden className={`h-2 w-2 rounded-full ${dot}`} />
      {label}
    </span>
  );
}

/** Stock against 3× the warning level — a quick "how full is the shelf" bar. */
function Level({ r, className = "" }: { r: StockRow; className?: string }) {
  const full = Math.max(1, r.lowAt * 3);
  const pct = Math.max(0, Math.min(100, (r.stock / full) * 100));
  const tone = { in: "bg-emerald-500", low: "bg-amber-500", out: "bg-red-500" }[state(r)];
  return (
    <div className={`h-1.5 w-full overflow-hidden rounded-full bg-black/[.06] ${className}`} aria-hidden>
      <div className={`h-full rounded-full ${tone}`} style={{ width: `${Math.max(pct, r.stock > 0 ? 4 : 0)}%` }} />
    </div>
  );
}

function Svg({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

/* ---------- in / out / stock-take sheet ---------- */

const MODES: [StockMode, string][] = [
  ["in", "ကုန်ဝင်"],
  ["out", "ကုန်ထွက်"],
  ["count", "စာရင်းစစ်"],
];

function AdjustSheet({ row, initialMode, canCost, onClose }: { row: StockRow; initialMode: StockMode; canCost: boolean; onClose: () => void }) {
  const m = useMoney();
  const [mode, setMode] = useState<StockMode>(initialMode);
  const [reason, setReason] = useState<StockReason>(MODE_REASONS[initialMode][0]);
  const [qtyText, setQtyText] = useState(initialMode === "count" ? String(Math.max(0, row.stock)) : "");
  const [unitIdx, setUnitIdx] = useState(-1); // -1 = base unit
  const [cost, setCost] = useState(0);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const unit = unitIdx < 0 ? { name: row.unit, factor: 1 } : row.units[unitIdx];
  const qty = toNum(qtyText) * unit.factor;
  const next = mode === "in" ? row.stock + qty : mode === "out" ? row.stock - qty : qty;
  const change = next - row.stock;
  const showCost = canCost && mode === "in" && reason === "purchase";
  const costPerUnit = cost > 0 ? cost : null;
  const ready = mode === "count" ? qtyText !== "" : qty > 0;

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && !pending && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose, pending]);

  const pickMode = (md: StockMode) => {
    setMode(md);
    setReason(MODE_REASONS[md][0]);
    setQtyText(md === "count" ? String(Math.max(0, row.stock)) : "");
    setUnitIdx(-1);
    setError("");
  };

  const submit = () => {
    if (!ready || pending) return;
    if (next < 0) return setError(`လက်ကျန် ${row.stock} ${row.unit} ပဲ ရှိပါတယ်။`);
    setError("");
    start(async () => {
      const res = await adjustStock({
        itemId: row.itemId,
        variantId: row.variantId,
        mode,
        qty,
        reason,
        note,
        unitCost: showCost && costPerUnit !== null ? Math.round(costPerUnit / unit.factor) : null,
      });
      if (res.ok) onClose();
      else setError(res.error);
    });
  };

  const step = (d: number) => setQtyText(String(Math.max(0, toNum(qtyText) + d)));

  return (
    <div className="fixed inset-0 z-[55] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="adjust-title">
      <div className="fade-in absolute inset-0 bg-[#141012]/45 backdrop-blur-[2px]" onClick={() => !pending && onClose()} aria-hidden />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="rise-in relative flex max-h-[94svh] w-full flex-col rounded-t-[28px] bg-white sm:max-w-[480px] sm:rounded-[28px]"
      >
        {/* header */}
        <div className="flex items-center gap-3 border-b border-black/[.06] px-5 py-4">
          <ItemThumb src={row.imageUrl} name={row.name} size={52} />
          <div className="min-w-0 flex-1">
            <h2 id="adjust-title" className="truncate text-[16.5px] font-bold leading-[1.5]">
              {row.name}
            </h2>
            <p className="num truncate text-[13px] leading-[1.5] text-ink-dim">
              {row.variant ? `${row.variant} · ` : ""}လက်ရှိ <span className="font-semibold text-[#141012]">{fmtQty(row.stock)}</span> {row.unit}
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={pending} aria-label="ပိတ်မယ်" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-dim hover:bg-[#f4f1f2]">
            <Svg d="M6 6l12 12M18 6L6 18" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {/* mode */}
          <div role="tablist" aria-label="လုပ်ဆောင်ချက်" className="grid grid-cols-3 gap-1 rounded-2xl bg-[#f4f1f2] p-1">
            {MODES.map(([md, label]) => (
              <button
                key={md}
                type="button"
                role="tab"
                aria-selected={mode === md}
                onClick={() => pickMode(md)}
                className="h-11 whitespace-nowrap rounded-xl text-[14px] font-semibold text-ink-dim transition-colors aria-selected:bg-white aria-selected:text-[#141012] aria-selected:shadow-sm"
              >
                {label}
              </button>
            ))}
          </div>

          {/* reason */}
          {MODE_REASONS[mode].length > 1 ? (
            <fieldset>
              <legend className="mb-2 text-[13px] font-semibold text-ink-dim">အကြောင်းရင်း</legend>
              <div className="flex flex-wrap gap-2">
                {MODE_REASONS[mode].map((k) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={reason === k}
                    onClick={() => setReason(k)}
                    className="inline-flex h-11 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[14px] font-semibold ring-1 ring-black/10 transition-colors aria-pressed:bg-pink-50 aria-pressed:text-pink-800 aria-pressed:ring-2 aria-pressed:ring-pink-500"
                  >
                    <Svg d={REASONS[k].icon} />
                    {REASONS[k].label}
                  </button>
                ))}
              </div>
            </fieldset>
          ) : null}

          {/* qty */}
          <div>
            <label htmlFor="adj-qty" className="mb-2 block text-[13px] font-semibold text-ink-dim">
              {mode === "count" ? "တကယ် ရေတွက်ရတဲ့ အရေအတွက်" : mode === "in" ? "ဝင်လာတဲ့ အရေအတွက်" : "ထွက်သွားတဲ့ အရေအတွက်"}
            </label>
            <div className="flex gap-2">
              <div className="flex min-w-0 flex-1 items-center rounded-2xl ring-1 ring-black/10 focus-within:ring-2 focus-within:ring-pink-400">
                <button type="button" onClick={() => step(-1)} aria-label="တစ်ခု လျှော့" className="grid h-12 w-12 shrink-0 place-items-center text-ink-dim hover:text-[#141012]">
                  <Svg d="M5 12h14" />
                </button>
                <input
                  id="adj-qty"
                  value={qtyText}
                  onChange={(e) => setQtyText(e.target.value.replace(/[^\d၀-၉]/g, ""))}
                  inputMode="numeric"
                  autoComplete="off"
                  autoFocus
                  placeholder="0"
                  className="num h-12 min-w-0 flex-1 bg-transparent text-center text-[20px] font-bold outline-none"
                />
                <button type="button" onClick={() => step(1)} aria-label="တစ်ခု တိုး" className="grid h-12 w-12 shrink-0 place-items-center text-ink-dim hover:text-[#141012]">
                  <Svg d="M12 5v14M5 12h14" />
                </button>
              </div>
              {row.units.length ? (
                <label className="relative shrink-0">
                  <span className="sr-only">ယူနစ်</span>
                  <select
                    value={unitIdx}
                    onChange={(e) => setUnitIdx(Number(e.target.value))}
                    className="h-12 appearance-none rounded-2xl bg-white pl-3.5 pr-9 text-[16px] font-semibold outline-none ring-1 ring-black/10 focus:ring-2 focus:ring-pink-400"
                  >
                    <option value={-1}>{row.unit}</option>
                    {row.units.map((u, i) => (
                      <option key={u.name} value={i}>
                        {u.name} (×{u.factor})
                      </option>
                    ))}
                  </select>
                  <svg viewBox="0 0 24 24" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-dim" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </label>
              ) : (
                <span className="grid h-12 shrink-0 place-items-center rounded-2xl bg-[#f4f1f2] px-4 text-[15px] font-semibold">{row.unit}</span>
              )}
            </div>
          </div>

          {/* purchase cost */}
          {showCost ? (
            <div>
              <label htmlFor="adj-cost" className="mb-2 block text-[13px] font-semibold text-ink-dim">
                ဝယ်ဈေး (1 {unit.name}) <span className="font-normal">· ထည့်ရင် ပစ္စည်းရဲ့ ဝယ်ဈေးကို update လုပ်မယ်</span>
              </label>
              <div className="relative">
                <MoneyText
                  id="adj-cost"
                  value={cost}
                  onValue={setCost}
                  blankZero
                  autoComplete="off"
                  placeholder={m.fmt(row.cost * unit.factor)}
                  className="num h-12 w-full rounded-2xl pl-4 pr-14 text-[16px] font-semibold outline-none ring-1 ring-black/10 placeholder:font-normal placeholder:text-ink-dim/60 focus:ring-2 focus:ring-pink-400"
                />
                <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[13px] text-ink-dim">{m.tag}</span>
              </div>
            </div>
          ) : null}

          {/* note */}
          <div>
            <label htmlFor="adj-note" className="mb-2 block text-[13px] font-semibold text-ink-dim">
              မှတ်ချက် <span className="font-normal">(မထည့်လည်း ရ)</span>
            </label>
            <input
              id="adj-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={200}
              autoComplete="off"
              placeholder={mode === "in" ? "ဥပမာ — ကိုအောင် ဆိုင်က ဝယ်" : mode === "out" ? "ဥပမာ — ပုလင်းကွဲ" : "ဥပမာ — လကုန် စာရင်းစစ်"}
              className="h-12 w-full rounded-2xl px-4 text-[16px] outline-none ring-1 ring-black/10 placeholder:text-ink-dim/60 focus:ring-2 focus:ring-pink-400"
            />
          </div>

          {/* preview */}
          <div className="flex items-center justify-between rounded-2xl bg-[#faf7f8] px-4 py-3">
            <span className="text-[13px] font-semibold text-ink-dim">ပြီးရင် လက်ကျန်</span>
            <span className="num flex items-baseline gap-2 text-[15px]">
              <span className="text-ink-dim">{fmtQty(row.stock)}</span>
              <span aria-hidden>→</span>
              <span className={`text-[19px] font-bold ${next < 0 ? "text-red-600" : ""}`}>{fmtQty(next)}</span>
              <span className="text-[12px] text-ink-dim">{row.unit}</span>
              {ready && change !== 0 ? (
                <span className={`rounded-md px-1.5 text-[12px] font-bold ${change > 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600"}`}>
                  {change > 0 ? "+" : "−"}
                  {fmtQty(Math.abs(change))}
                </span>
              ) : null}
            </span>
          </div>

          {error ? (
            <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-[14px] leading-[1.6] text-red-700">
              {error}
            </p>
          ) : null}
        </div>

        <div className="border-t border-black/[.06] px-5 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
          <button
            type="submit"
            disabled={!ready || pending}
            aria-busy={pending}
            className="btn-primary flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-[16px] font-semibold disabled:opacity-50"
          >
            {pending ? <Spinner className="h-5 w-5" /> : null}
            {mode === "in" ? "ကုန်ဝင် မှတ်မယ်" : mode === "out" ? "ကုန်ထွက် မှတ်မယ်" : "စာရင်းစစ် သိမ်းမယ်"}
          </button>
        </div>
      </form>
    </div>
  );
}
