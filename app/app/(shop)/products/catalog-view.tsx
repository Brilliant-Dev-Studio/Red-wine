"use client";

import { importItemsFile } from "../../import-actions";
import { ImportButton } from "../import-sheet";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { Icon3D } from "@/app/_components/ui/icon-3d";
import { Pagination } from "@/app/_components/ui/pagination";
import { usePaged } from "@/app/_components/ui/use-paged";
import { ItemThumb } from "@/app/_components/ui/item-thumb";
import { Spinner } from "@/app/_components/ui/spinner";
import type { CatalogRow } from "@/lib/catalog-data";
import type { BusinessType, ItemKind } from "@/lib/db/schema";
import type { OptionLibrary } from "@/lib/option-library";
import { useMoney } from "@/app/_components/money";
import { stockBreakdown } from "@/lib/units";
import { deleteItem } from "./actions";
import { ItemSheet } from "./item-form";

/* Product / service list: toolbar (search, category, stock status, sort,
   CSV export) above a numbered table on md+ and numbered cards on phones.
   Row actions: view (detail page), edit, copy, delete. */

type Category = { id: string; name: string; count: number };
type StockFilter = "all" | "in" | "low" | "out";
type Sort = "name" | "new" | "price-desc" | "price-asc" | "stock-asc";

const SORTS: [Sort, string][] = [
  ["name", "နာမည် (က–အ)"],
  ["price-desc", "ဈေး များ → နည်း"],
  ["price-asc", "ဈေး နည်း → များ"],
  ["stock-asc", "လက်ကျန် နည်းဆုံး"],
  ["new", "ထည့်ထားတဲ့ အစဉ်"],
];

const PAGE = 25;
/* Scroll target after a page change: the toolbar above the list. */
const ANCHOR = "catalog-top";

function stockState(r: CatalogRow): "in" | "low" | "out" {
  const left = r.stock ?? 0;
  if (left <= 0) return "out";
  return left <= r.lowStockAt ? "low" : "in";
}

export function CatalogView({
  kind,
  businessType,
  rows,
  categories,
  library,
  initialQuery,
  initialCat = "",
  initialCreate = false,
  showCost = true,
}: {
  kind: ItemKind;
  businessType: BusinessType;
  rows: CatalogRow[];
  categories: Category[];
  library: OptionLibrary;
  initialQuery: string;
  /** Category id from `?cat=` ("none" = items without one). */
  initialCat?: string;
  initialCreate?: boolean;
  /** Off for staff without "viewCost": no stock value, margins or cost column. */
  showCost?: boolean;
}) {
  const m = useMoney();
  const product = kind === "product";
  const noun = product ? "ကုန်ပစ္စည်း" : "ဝန်ဆောင်မှု";
  const [q, setQ] = useState(initialQuery);
  const [cat, setCat] = useState(initialCat);
  const [stock, setStock] = useState<StockFilter>("all");
  const [sort, setSort] = useState<Sort>("name");
  const base = product ? "/app/products" : "/app/services";
  const [sheet, setSheet] = useState<{ item: CatalogRow | null; copy?: boolean } | null>(initialCreate ? { item: null } : null);
  const [toDelete, setToDelete] = useState<CatalogRow | null>(null);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = rows.filter(
      (r) =>
        (!cat || (cat === "none" ? !r.categoryId : r.categoryId === cat)) &&
        (stock === "all" || stockState(r) === stock) &&
        (!needle ||
          r.name.toLowerCase().includes(needle) ||
          r.barcode?.includes(needle) ||
          r.liveCode?.toLowerCase() === needle ||
          r.category?.toLowerCase().includes(needle) ||
          r.units.some((u) => u.barcode?.includes(needle)) ||
          r.variants.some((v) => v.barcode?.includes(needle) || v.values.join(" ").toLowerCase().includes(needle))),
    );
    const by: Record<Sort, (a: CatalogRow, b: CatalogRow) => number> = {
      name: (a, b) => a.name.localeCompare(b.name, "my"),
      new: () => 0,
      "price-desc": (a, b) => b.price - a.price,
      "price-asc": (a, b) => a.price - b.price,
      "stock-asc": (a, b) => (a.stock ?? 0) - (b.stock ?? 0),
    };
    return sort === "new" ? list : [...list].sort(by[sort]);
  }, [rows, q, cat, stock, sort]);

  const stockValue = rows.reduce((t, r) => t + (r.stock ?? 0) * r.cost, 0);
  const counts = { low: rows.filter((r) => stockState(r) === "low").length, out: rows.filter((r) => stockState(r) === "out").length };
  const filtered = q || cat || stock !== "all";
  const paged = usePaged(shown, PAGE, `${q}|${cat}|${stock}|${sort}`);

  return (
    <div id={ANCHOR} className="scroll-mt-24 space-y-4 sm:space-y-5">
      {/* heading */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[clamp(1.3rem,2.4vw,1.7rem)] leading-normal">{product ? "ကုန်ပစ္စည်းများ" : "ဝန်ဆောင်မှုများ"}</h1>
          <p className="text-[13.5px] text-ink-dim">
            {noun} <span className="num font-semibold text-pink-950">{rows.length}</span> ခု
            {product && showCost ? (
              <>
                {" "}
                · Stock တန်ဖိုး <span className="num font-semibold text-pink-950">{m.fmt(stockValue)}</span> {m.unit}
                {counts.low + counts.out ? (
                  <>
                    {" "}
                    · <span className="font-semibold text-amber-800">နည်းနေ/ကုန် {counts.low + counts.out}</span>
                  </>
                ) : null}
              </>
            ) : null}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
          <Link href="/app/categories" className="inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-[14.5px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5] max-sm:flex-1">
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
            </svg>
            အုပ်စုများ
          </Link>
          {product ? (
            <Link href="/app/products/errors" className="inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-[14.5px] font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-50 max-sm:flex-1">
              <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M12 3l9 16H3zM12 10v4M12 17h.01" />
              </svg>
              Error
            </Link>
          ) : null}
          {product ? (
            <Link href="/app/products/prices" className="inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-[14.5px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5] max-sm:flex-1">
              <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M20.6 13.4l-7.2 7.2a2 2 0 01-2.8 0L3 13V3h10l7.6 7.6a2 2 0 010 2.8zM7.5 7.5h.01" />
              </svg>
              ဈေးနှုန်း ပြင်မယ်
            </Link>
          ) : null}
          {product ? (
            <Link href="/app/products/labels" className="inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-[14.5px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5] max-sm:flex-1">
              <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M4 6v12M7 6v12M10 6v12M14 6v12M17 6v12M20 6v12" />
              </svg>
              Label print
            </Link>
          ) : null}
          <ImportButton noun={noun} template={`/app/import-template?kind=${kind}`} run={importItemsFile.bind(null, kind)} />
          <button
            type="button"
            onClick={() => setSheet({ item: null })}
            className="btn-primary inline-flex h-12 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold max-sm:flex-1"
          >
            <span aria-hidden className="text-[20px] leading-none">
              +
            </span>
            {noun} ထည့်မယ်
          </button>
        </div>
      </div>

      {/* toolbar */}
      <div className="grid gap-2.5 rounded-3xl bg-white p-3 ring-1 ring-black/[.06] sm:grid-cols-2 sm:p-4 lg:grid-cols-[minmax(0,1fr)_auto_auto_auto_auto]">
        <div className="relative sm:col-span-2 lg:col-span-1">
          <svg
            viewBox="0 0 24 24"
            className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-dim/60"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            aria-hidden
          >
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label={`${noun} ရှာမယ်`}
            placeholder={product ? "နာမည်၊ barcode၊ live code နဲ့ ရှာမယ်…" : "နာမည်နဲ့ ရှာမယ်…"}
            className="h-12 w-full rounded-2xl bg-[#f6f4f5] pl-10 pr-3 text-[16px] outline-none ring-1 ring-black/[.04] placeholder:text-ink-dim/55 focus:bg-white focus:ring-2 focus:ring-pink-400 sm:text-[15px]"
          />
        </div>
        <Select label="အုပ်စု" value={cat} onChange={setCat}>
          <option value="">အုပ်စု အားလုံး</option>
          {categories
            .filter((c) => c.count > 0)
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.count})
              </option>
            ))}
          {rows.some((r) => !r.categoryId) ? <option value="none">အုပ်စု မရှိ ({rows.filter((r) => !r.categoryId).length})</option> : null}
        </Select>
        {product ? (
          <Select label="လက်ကျန်" value={stock} onChange={(v) => setStock(v as StockFilter)}>
            <option value="all">လက်ကျန် အားလုံး</option>
            <option value="in">လက်ကျန်ရှိ</option>
            <option value="low">နည်းနေ ({counts.low})</option>
            <option value="out">ကုန်ပြီ ({counts.out})</option>
          </Select>
        ) : null}
        <Select label="စီရန်" value={sort} onChange={(v) => setSort(v as Sort)}>
          {SORTS.filter(([k]) => product || k !== "stock-asc").map(([k, l]) => (
            <option key={k} value={k}>
              စီရန် · {l}
            </option>
          ))}
        </Select>
        <button
          type="button"
          onClick={() => exportCsv(shown, product ? "products" : "services", showCost, m.scale)}
          disabled={!shown.length}
          className="inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-white px-4 text-[14px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5] disabled:opacity-50"
        >
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
          </svg>
          CSV ထုတ်မယ်
        </button>
      </div>

      {rows.length === 0 ? (
        <div className="grid place-items-center rounded-3xl bg-white px-6 py-14 text-center ring-1 ring-black/[.06]">
          <Icon3D name={product ? "package" : "scissors"} size={56} />
          <h2 className="mt-3 text-[18px]">{noun} မရှိသေးပါ</h2>
          <p className="mt-1 max-w-sm text-[14px] text-ink-dim">ပထမဆုံး {noun}ကို ထည့်လိုက်ပါ။ နာမည်နဲ့ ဈေးပဲ လိုပါတယ်။</p>
          <button type="button" onClick={() => setSheet({ item: null })} className="btn-primary mt-5 inline-flex h-12 items-center gap-2 rounded-full px-6 text-[15px] font-semibold">
            <span aria-hidden className="text-[20px] leading-none">
              +
            </span>{" "}
            {noun} ထည့်မယ်
          </button>
        </div>
      ) : shown.length === 0 ? (
        <div className="rounded-3xl bg-white px-6 py-12 text-center ring-1 ring-black/[.06]">
          <p className="text-[15px] font-semibold">ရှာမတွေ့ပါ</p>
          <button type="button" onClick={() => (setQ(""), setCat(""), setStock("all"))} className="mt-2 h-11 rounded-full px-4 text-[14px] font-semibold text-pink-700 hover:bg-pink-50">
            Filter တွေ ဖယ်မယ်
          </button>
        </div>
      ) : (
        <>
          {filtered ? (
            <p className="-mt-1 text-[13px] text-ink-dim" aria-live="polite">
              <span className="num font-semibold text-pink-950">{shown.length}</span> ခု တွေ့ပါတယ်
            </p>
          ) : null}

          {/* phone: cards */}
          <ul className="space-y-2.5 md:hidden">
            {paged.items.map((r) => (
              <li key={r.id} className="relative flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-black/[.06] has-[[aria-expanded=true]]:z-20">
                <ItemThumb src={r.imageUrl} name={r.name} size={52} className="rounded-xl" />
                <div className="min-w-0 flex-1">
                  <Link href={`${base}/${r.id}`} className="block truncate text-[15px] font-semibold leading-[1.5] after:absolute after:inset-0">
                    {r.name}
                  </Link>
                  <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[12.5px] text-ink-dim">
                    {product ? <StockDot r={r} /> : <span className="num whitespace-nowrap">{r.durationMin ? `${r.durationMin} မိနစ်` : "—"}</span>}
                    {r.category ? <span className="truncate">· {r.category}</span> : null}
                  </div>
                  <p className="num mt-0.5 text-[15px] font-bold">
                    {m.fmt(r.price)} <span className="text-[11.5px] font-medium text-ink-dim">{m.unit}</span>
                  </p>
                </div>
                <div className="relative z-10 flex shrink-0 flex-col items-end gap-1">
                  <RowMenu r={r} href={`${base}/${r.id}`} onEdit={() => setSheet({ item: r })} onCopy={() => setSheet({ item: r, copy: true })} onDelete={() => setToDelete(r)} withEdit />
                </div>
              </li>
            ))}
          </ul>

          {/* md+: table */}
          <div className="hidden rounded-3xl bg-white ring-1 ring-black/[.06] md:block">
            <table className="w-full table-fixed text-left">
              <thead className="text-[12px] font-semibold text-ink-dim">
                <tr className="border-b border-black/[.06] [&>th]:bg-[#faf8f9] [&>th]:py-3 [&>th:first-child]:rounded-tl-3xl [&>th:last-child]:rounded-tr-3xl">
                  <th scope="col" className="w-12 pl-5 pr-1 text-right">
                    #
                  </th>
                  <th scope="col" className="px-4">
                    {noun}
                  </th>
                  <th scope="col" className="hidden w-40 px-4 lg:table-cell">
                    အုပ်စု
                  </th>
                  <th scope="col" className="w-36 px-4 text-right">
                    {product ? "လက်ကျန်" : "ကြာချိန်"}
                  </th>
                  <th scope="col" className="w-40 px-4 text-right">
                    ဈေး
                  </th>
                  <th scope="col" className="w-[7.5rem] pl-2 pr-5 text-right">
                    <span className="sr-only">လုပ်ဆောင်ချက်</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[.05]">
                {paged.items.map((r, i) => {
                  const sub = product ? stockBreakdown(r.stock, r.unit, r.units) : null;
                  return (
                    <tr key={r.id} className="group transition-colors hover:bg-[#fcf8fa] [&:last-child>td:first-child]:rounded-bl-3xl [&:last-child>td:last-child]:rounded-br-3xl">
                      <td className="num py-3 pl-5 pr-1 text-right align-middle text-[12.5px] text-ink-dim">{paged.offset + i + 1}</td>
                      <td className="px-4 py-3 align-middle">
                        <div className="flex items-center gap-3">
                          <ItemThumb src={r.imageUrl} name={r.name} size={48} className="rounded-xl" />
                          <div className="min-w-0">
                            <Link href={`${base}/${r.id}`} className="block truncate text-[14.5px] font-semibold leading-[1.5] group-hover:text-pink-700 hover:underline">
                              {r.name}
                            </Link>
                            <p className="truncate text-[12px] leading-[1.5] text-ink-dim">
                              <span className="lg:hidden">{r.category ? `${r.category} · ` : ""}</span>
                              {meta(r)}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="hidden px-4 py-3 align-middle lg:table-cell">{r.category ? <CatChip>{r.category}</CatChip> : <span className="text-ink-dim/60">—</span>}</td>
                      <td className="px-4 py-3 text-right align-middle">
                        {product ? (
                          <>
                            <p className="num whitespace-nowrap text-[14.5px] font-bold leading-[1.5]">
                              {fmtQty(r.stock ?? 0)} <span className="text-[11.5px] font-medium text-ink-dim">{r.unit}</span>
                            </p>
                            <p className="flex justify-end" title={sub ? `= ${sub}` : undefined}>
                              <StockDot r={r} />
                            </p>
                          </>
                        ) : (
                          <>
                            <p className="num whitespace-nowrap text-[14.5px] font-bold leading-[1.5]">{r.durationMin ? `${r.durationMin} မိနစ်` : "—"}</p>
                            {r.commissionPct ? <p className="num text-[12px] text-ink-dim">Commission {r.commissionPct}%</p> : null}
                          </>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right align-middle">
                        <p className="num whitespace-nowrap text-[14.5px] font-bold leading-[1.5]">
                          {m.fmt(r.price)} <span className="text-[11.5px] font-medium text-ink-dim">{m.unit}</span>
                        </p>
                        {showCost ? <Margin r={r} /> : null}
                      </td>
                      <td className="py-3 pl-2 pr-5 align-middle">
                        <div className="flex justify-end gap-1">
                          <RowMenu r={r} href={`${base}/${r.id}`} onEdit={() => setSheet({ item: r })} onCopy={() => setSheet({ item: r, copy: true })} onDelete={() => setToDelete(r)} withEdit />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <Pagination page={paged.page} pages={paged.pages} total={shown.length} size={PAGE} onChange={paged.setPage} anchorId={ANCHOR} />
        </>
      )}

      {sheet ? (
        <ItemSheet
          kind={kind}
          businessType={businessType}
          item={sheet.item}
          copy={sheet.copy}
          categories={categories.map((c) => c.name)}
          library={library}
          usedUnits={rows.map((r) => r.unit)}
          showCost={showCost}
          onClose={() => {
            setSheet(null);
            if (initialCreate) window.history.replaceState(null, "", base);
          }}
        />
      ) : null}
      {toDelete ? <ConfirmDelete item={toDelete} onClose={() => setToDelete(null)} /> : null}
    </div>
  );
}

/* ---------- row pieces ---------- */

/** Edit button + "⋯" menu (details, copy, delete). */
function RowMenu({ r, href, withEdit, onEdit, onCopy, onDelete }: { r: CatalogRow; href: string; withEdit?: boolean; onEdit: () => void; onCopy: () => void; onDelete: () => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const id = `menu-${r.id}`;

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const btn = "grid h-11 w-11 place-items-center rounded-xl text-ink-dim transition-colors hover:bg-[#f4f1f2] hover:text-pink-950";
  const item = "flex h-11 w-full items-center gap-2.5 rounded-xl px-3 text-left text-[14px] font-medium hover:bg-[#f6f4f5]";
  const pick = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };

  return (
    <div ref={box} className="relative flex gap-1">
      {withEdit ? (
        <button type="button" onClick={onEdit} aria-label={`${r.name} ပြင်မယ်`} title="ပြင်မယ်" className={btn}>
          <Svg d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />
        </button>
      ) : null}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`${r.name} နောက်ထပ်`}
        title="နောက်ထပ်"
        className={`${btn} ${open ? "bg-[#f4f1f2] text-pink-950" : ""}`}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
          <circle cx="5" cy="12" r="1.7" />
          <circle cx="12" cy="12" r="1.7" />
          <circle cx="19" cy="12" r="1.7" />
        </svg>
      </button>
      {open ? (
        <div id={id} role="menu" className="fade-in absolute right-0 top-12 z-30 w-48 rounded-2xl bg-white p-1.5 shadow-[0_12px_32px_-8px_rgba(20,16,18,.25)] ring-1 ring-black/[.07]">
          <Link role="menuitem" href={href} className={item}>
            <Svg d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 15a3 3 0 100-6 3 3 0 000 6z" />
            အသေးစိတ်
          </Link>
          <button role="menuitem" type="button" onClick={pick(onCopy)} className={item}>
            <Svg d="M9 9h10v11H9zM5 15V4h10" />
            ကော်ပီကူးမယ်
          </button>
          <div className="my-1 h-px bg-black/[.06]" aria-hidden />
          <button role="menuitem" type="button" onClick={pick(onDelete)} className={`${item} text-red-600 hover:bg-red-50`}>
            <Svg d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
            ဖျက်မယ်
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** Stock counts — not money. */
const fmtQty = (n: number) => new Intl.NumberFormat("en-US").format(n);

function meta(r: CatalogRow) {
  const bits: string[] = [];
  if (r.variants.length) bits.push(`${r.options.map((o) => o.name).join(" × ")} · ${r.variants.length} မျိုး`);
  else if (r.barcode) bits.push(r.barcode);
  if (r.units.length) bits.push(r.units.map((u) => `${u.name} ×${u.factor}`).join(" · "));
  if (r.liveCode) bits.push(`Live ${r.liveCode}`);
  if (r.kind === "service" && r.commissionPct) bits.push(`Commission ${r.commissionPct}%`);
  return bits.join(" · ") || (r.kind === "product" ? `ယူနစ် · ${r.unit}` : "ဝန်ဆောင်မှု");
}

function Margin({ r }: { r: CatalogRow }) {
  const m = useMoney();
  if (!r.price) return null;
  const profit = r.price - r.cost;
  return (
    <p className="num whitespace-nowrap text-[12px] leading-[1.5] text-ink-dim">
      {r.kind === "product" ? "ဝယ်" : "ကုန်ကျ"} {m.fmt(r.cost)} ·{" "}
      <span className={profit < 0 ? "font-semibold text-red-700" : "font-semibold text-emerald-700"}>
        {profit < 0 ? "−" : "+"}
        {Math.abs(Math.round((profit / r.price) * 100))}%
      </span>
    </p>
  );
}

function StockDot({ r }: { r: CatalogRow }) {
  const s = stockState(r);
  const [dot, text, label] = { in: ["bg-emerald-500", "text-emerald-700", "လက်ကျန်ရှိ"], low: ["bg-amber-500", "text-amber-700", "နည်းနေ"], out: ["bg-red-500", "text-red-600", "ကုန်ပြီ"] }[s];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-[12px] font-semibold leading-[1.5] ${text}`}>
      <span aria-hidden className={`h-2 w-2 rounded-full ${dot}`} />
      {label}
    </span>
  );
}

function CatChip({ children }: { children: ReactNode }) {
  return <span className="inline-block max-w-full truncate whitespace-nowrap rounded-lg bg-pink-50 px-2 py-1 align-middle text-[12px] font-semibold text-pink-800">{children}</span>;
}

function Svg({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

function Select({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: ReactNode }) {
  return (
    <div className="relative">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-12 w-full appearance-none rounded-2xl bg-white pl-4 pr-10 text-[16px] font-semibold ring-1 ring-black/10 outline-none hover:bg-[#faf8f9] focus:ring-2 focus:ring-pink-400 sm:text-[14px] lg:w-auto"
      >
        {children}
      </select>
      <svg
        viewBox="0 0 24 24"
        className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-dim"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        aria-hidden
      >
        <path d="M6 9l6 6 6-6" />
      </svg>
    </div>
  );
}

/* ---------- delete confirm ---------- */

export function ConfirmDelete({ item, redirectTo, onClose }: { item: CatalogRow; redirectTo?: string; onClose: () => void }) {
  const [pending, start] = useTransition();
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    cancel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6" role="alertdialog" aria-modal="true" aria-labelledby="del-title" aria-describedby="del-body">
      <button type="button" aria-label="ပိတ်မယ်" onClick={() => !pending && onClose()} className="fade-in absolute inset-0 bg-[#141012]/45 backdrop-blur-[2px]" />
      <div className="rise-in relative w-full rounded-t-[28px] bg-white p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:max-w-[420px] sm:rounded-[28px]">
        <h2 id="del-title" className="text-[18px]">
          ဖျက်မှာ သေချာလား?
        </h2>
        <p id="del-body" className="mt-1.5 text-[14.5px] text-ink-dim">
          <b className="text-pink-950">{item.name}</b>
          {item.variants.length ? ` နဲ့ variant ${item.variants.length} မျိုး` : ""} ကို ဖျက်ပါမယ်။ အရင်ရောင်းထားတဲ့ မှတ်တမ်းတွေတော့ ကျန်ပါမယ်။
        </p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button ref={cancel} type="button" onClick={onClose} disabled={pending} className="h-12 rounded-full px-5 text-[15px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5]">
            မဖျက်တော့ဘူး
          </button>
          <button
            type="button"
            disabled={pending}
            aria-busy={pending}
            onClick={() =>
              start(async () => {
                await deleteItem(item.id, redirectTo as "/app/products" | "/app/services" | undefined);
                onClose();
              })
            }
            className="inline-flex h-12 min-w-[8rem] items-center justify-center gap-2 rounded-full bg-red-600 px-5 text-[15px] font-semibold text-white hover:bg-red-700 disabled:opacity-80"
          >
            {pending ? <Spinner className="h-4 w-4" /> : null}
            ဖျက်မယ်
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- CSV export (opens in Excel; BOM keeps Myanmar text readable) ---------- */

function exportCsv(rows: CatalogRow[], name: string, withCost: boolean, scale = 1) {
  // money in whole currency units (12.5 for $12.50), like the reports export
  const $ = (n: number | null | undefined) => (n === null || n === undefined ? "" : n / scale);
  const head = ["#", "နာမည်", "Variant", "အုပ်စု", "ယူနစ်", "Barcode", "Live code", "လက်ကျန်", "ဝယ်ဈေး", "ရောင်းဈေး", "လက်ကားဈေး"];
  const lines: (string | number)[][] = [];
  rows.forEach((r, i) => {
    const base = [i + 1, r.name];
    if (r.variants.length) {
      for (const v of r.variants) lines.push([...base, v.values.join(" / "), r.category ?? "", r.unit, v.barcode ?? "", r.liveCode ?? "", v.stock, $(r.cost), $(v.price ?? r.price), $(r.wholesalePrice)]);
    } else {
      lines.push([...base, "", r.category ?? "", r.unit, r.barcode ?? "", r.liveCode ?? "", r.stock ?? "", $(r.cost), $(r.price), $(r.wholesalePrice)]);
    }
  });
  const cell = (v: string | number) => {
    const t = String(v);
    return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const COST = 8; // the ဝယ်ဈေး column, left out for staff who may not see it
  const csv = "﻿" + [head, ...lines].map((l) => (withCost ? l : l.filter((_, k) => k !== COST)).map(cell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: `easypos-${name}-${new Date().toISOString().slice(0, 10)}.csv` });
  a.click();
  URL.revokeObjectURL(url);
}
