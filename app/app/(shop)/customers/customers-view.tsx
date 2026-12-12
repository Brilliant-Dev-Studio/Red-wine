"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useMoney } from "@/app/_components/money";
import { Icon3D } from "@/app/_components/ui/icon-3d";
import { Pagination } from "@/app/_components/ui/pagination";
import { usePaged } from "@/app/_components/ui/use-paged";
import type { CustomerRow } from "@/lib/customers-data";
import { ago, Avatar, EDIT_ICON, PHONE_ICON, Svg, TRASH_ICON } from "./bits";
import { ConfirmDeleteCustomer, CustomerSheet, type CustomerForm } from "./customer-sheet";
import { importCustomersFile } from "../../import-actions";
import { ImportButton } from "../import-sheet";

const PAGE = 25;
type Filter = "all" | "due" | "regular" | "away";
type Sort = "recent" | "spent" | "orders" | "due" | "name";

/** Regular: 3+ orders. Away: ordered before but not in 30+ days. */
const isRegular = (r: CustomerRow) => r.orders >= 3;
const isAway = (r: CustomerRow) => r.daysAgo !== null && r.daysAgo >= 30;

/** `children`: the KPI tiles, rendered on the server. */
export function CustomersView({ rows, children }: { rows: CustomerRow[]; children: ReactNode }) {
  const m = useMoney();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("recent");
  const [sheet, setSheet] = useState<CustomerForm | "new" | null>(null);
  const [toDelete, setToDelete] = useState<CustomerRow | null>(null);

  const counts = {
    all: rows.length,
    due: rows.filter((r) => r.due > 0).length,
    regular: rows.filter(isRegular).length,
    away: rows.filter(isAway).length,
  };

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const digits = needle.replace(/[၀-၉]/g, (d) => String(d.charCodeAt(0) - 0x1040)).replace(/\D/g, "");
    const list = rows.filter(
      (r) =>
        (filter === "all" || (filter === "due" ? r.due > 0 : filter === "regular" ? isRegular(r) : isAway(r))) &&
        (!needle || r.name.toLowerCase().includes(needle) || (digits.length >= 3 && (r.phone ?? "").includes(digits)) || (r.address ?? "").toLowerCase().includes(needle)),
    );
    const by: Record<Sort, (a: CustomerRow, b: CustomerRow) => number> = {
      recent: (a, b) => (a.daysAgo ?? 1e9) - (b.daysAgo ?? 1e9) || b.createdAt.localeCompare(a.createdAt),
      spent: (a, b) => b.spent - a.spent,
      orders: (a, b) => b.orders - a.orders,
      due: (a, b) => b.due - a.due,
      name: (a, b) => a.name.localeCompare(b.name),
    };
    return [...list].sort(by[sort]);
  }, [rows, q, filter, sort]);
  const paged = usePaged(shown, PAGE, `${q}|${filter}|${sort}`);

  const edit = (r: CustomerRow) => setSheet({ id: r.id, name: r.name, phone: r.phone, address: r.address, note: r.note });

  return (
    <div id="customers-top" className="scroll-mt-24 space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[clamp(1.3rem,2.4vw,1.7rem)] leading-normal">ဖောက်သည်များ</h1>
          <p className="text-[13.5px] text-ink-dim">
            <span className="num font-semibold text-pink-950">{rows.length}</span> ယောက် · ဘယ်သူ ဘာဝယ်၊ ဘယ်တော့ လာလဲ
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
          <ImportButton noun="ဖောက်သည်" template="/app/import-template?kind=customer" run={importCustomersFile} />
          <button type="button" onClick={() => setSheet("new")} className="btn-primary inline-flex h-12 items-center gap-2 rounded-full px-5 text-[15px] font-semibold max-sm:flex-1 max-sm:justify-center">
            <Svg d="M12 5v14M5 12h14" />
            <span className="whitespace-nowrap">ဖောက်သည် အသစ်</span>
          </button>
        </div>
      </div>
      {rows.length ? children : null}
      {rows.length === 0 ? (
        <div className="grid place-items-center rounded-3xl bg-white px-6 py-14 text-center ring-1 ring-black/[.06]">
          <Icon3D name="people" size={56} />
          <h2 className="mt-3 text-[18px]">ဖောက်သည် မရှိသေးပါ</h2>
          <p className="mt-1 max-w-sm text-[14px] leading-[1.6] text-ink-dim">ငွေရှင်းတဲ့အခါ ဖောက်သည် ထည့်ရင်လည်း ဒီမှာ အလိုလို ရောက်လာပါမယ်။</p>
          <button type="button" onClick={() => setSheet("new")} className="btn-primary mt-5 inline-flex h-12 items-center gap-2 rounded-full px-6 text-[15px] font-semibold">
            <Svg d="M12 5v14M5 12h14" />
            ဖောက်သည် ထည့်မယ်
          </button>
        </div>
      ) : (
        <>
          {/* toolbar */}
          <div className="flex flex-col gap-2.5 xl:flex-row xl:items-center">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">ဖောက်သည် ရှာမယ်</span>
              <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-dim/60" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
                <path d="M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-3.5-3.5" />
              </svg>
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="နာမည်၊ ဖုန်း၊ လိပ်စာ…"
                autoComplete="off"
                enterKeyHint="search"
                className="h-12 w-full rounded-2xl bg-white pl-11 pr-4 text-[16px] outline-none ring-1 ring-black/[.08] placeholder:text-ink-dim/60 focus:ring-2 focus:ring-pink-400"
              />
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div role="tablist" aria-label="စစ်ရန်" className="grid grid-cols-4 gap-1 rounded-2xl bg-white p-1 ring-1 ring-black/[.07] sm:flex-1 xl:flex-none">
                {(
                  [
                    ["all", "အားလုံး"],
                    ["regular", "ပုံမှန်"],
                    ["due", "အကြွေးရှိ"],
                    ["away", "မလာတာကြာ"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={filter === id}
                    onClick={() => setFilter(id)}
                    className="flex h-10 flex-col items-center justify-center whitespace-nowrap rounded-xl px-2 text-[12.5px] font-semibold leading-tight text-ink-dim transition-colors aria-selected:bg-[#141012] aria-selected:text-white sm:flex-row sm:gap-1.5 sm:px-3 sm:text-[13.5px]"
                  >
                    {label}
                    <span className="num text-[11px] opacity-70">{counts[id]}</span>
                  </button>
                ))}
              </div>
              <label className="relative shrink-0">
                <span className="sr-only">စီရန်</span>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as Sort)}
                  className="h-12 w-full appearance-none rounded-2xl bg-white pl-3.5 pr-9 text-[16px] font-semibold outline-none ring-1 ring-black/[.08] focus:ring-2 focus:ring-pink-400 sm:text-[15px]"
                >
                  <option value="recent">မကြာခင်က လာတာ</option>
                  <option value="spent">ဝယ်ငွေ များတာ</option>
                  <option value="orders">လာတာ များတာ</option>
                  <option value="due">အကြွေး များတာ</option>
                  <option value="name">နာမည်</option>
                </select>
                <svg viewBox="0 0 24 24" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-dim" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </label>
            </div>
          </div>

          {shown.length === 0 ? (
            <p className="rounded-3xl bg-white p-8 text-center text-[14.5px] text-ink-dim ring-1 ring-black/[.06]">ကိုက်တဲ့ ဖောက်သည် မရှိပါ။</p>
          ) : (
            <>
              {/* phone */}
              <ul className="space-y-2.5 md:hidden">
                {paged.items.map((r) => (
                  <li key={r.id} className="relative flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-black/[.06] has-[[aria-expanded=true]]:z-20">
                    <Avatar name={r.name} size={46} />
                    <div className="min-w-0 flex-1">
                      <Link href={`/app/customers/${r.id}`} className="block truncate text-[15px] font-semibold leading-[1.5] after:absolute after:inset-0">
                        {r.name}
                      </Link>
                      <p className="num truncate text-[12.5px] leading-[1.5] text-ink-dim">
                        {r.orders} ကြိမ် · {m.fmt(r.spent)} {m.unit} · {ago(r.daysAgo)}
                      </p>
                      {r.due > 0 ? <DueTag r={r} /> : null}
                    </div>
                    <div className="relative z-10 flex shrink-0 gap-1">
                      {r.phone ? (
                        <a href={`tel:${r.phone}`} aria-label={`${r.name} ကို ဖုန်းခေါ်မယ်`} className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100">
                          <Svg d={PHONE_ICON} />
                        </a>
                      ) : null}
                      <RowMenu r={r} onEdit={() => edit(r)} onDelete={() => setToDelete(r)} />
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
                        ဖောက်သည်
                      </th>
                      <th scope="col" className="w-36 px-4">
                        နောက်ဆုံး လာတာ
                      </th>
                      <th scope="col" className="hidden w-40 px-4 text-right lg:table-cell">
                        ဝယ်ငွေ
                      </th>
                      <th scope="col" className="w-32 px-4 text-right">
                        အကြွေး
                      </th>
                      <th scope="col" className="w-[7.5rem] pl-2 pr-5">
                        <span className="sr-only">လုပ်ဆောင်ချက်</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[.05]">
                    {paged.items.map((r, i) => (
                      <tr key={r.id} className="group hover:bg-[#fcf8fa] [&:last-child>td:first-child]:rounded-bl-3xl [&:last-child>td:last-child]:rounded-br-3xl">
                        <td className="num py-3 pl-5 pr-1 text-right align-middle text-[12.5px] text-ink-dim">{paged.offset + i + 1}</td>
                        <td className="px-4 py-3 align-middle">
                          <div className="flex items-center gap-3">
                            <Avatar name={r.name} />
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <Link href={`/app/customers/${r.id}`} className="truncate text-[14.5px] font-semibold leading-[1.5] group-hover:text-pink-700 hover:underline">
                                  {r.name}
                                </Link>
                                {isRegular(r) ? <span className="shrink-0 rounded-md bg-pink-50 px-1.5 text-[11px] font-semibold leading-[1.6] text-pink-700">ပုံမှန်</span> : r.isNew ? <span className="shrink-0 rounded-md bg-sky-50 px-1.5 text-[11px] font-semibold leading-[1.6] text-sky-700">အသစ်</span> : null}
                              </div>
                              <p className="num truncate text-[12px] leading-[1.5] text-ink-dim">{[r.phone, r.address].filter(Boolean).join(" · ") || "ဖုန်း မရှိ"}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 align-middle">
                          <p className={`text-[14px] font-semibold leading-[1.5] ${isAway(r) ? "text-amber-700" : ""}`}>{ago(r.daysAgo)}</p>
                          <p className="num text-[12px] leading-[1.5] text-ink-dim">{r.orders} ကြိမ် ဝယ်</p>
                        </td>
                        <td className="hidden px-4 py-3 text-right align-middle lg:table-cell">
                          <p className="num whitespace-nowrap text-[14.5px] font-bold leading-[1.5]">
                            {m.fmt(r.spent)} <span className="text-[11.5px] font-medium text-ink-dim">{m.unit}</span>
                          </p>
                          <p className="num whitespace-nowrap text-[12px] leading-[1.5] text-ink-dim">{r.orders ? `ပျမ်းမျှ ${m.fmt(Math.round(r.spent / r.orders))}` : "—"}</p>
                        </td>
                        <td className="px-4 py-3 text-right align-middle">{r.due > 0 ? <DueTag r={r} /> : <span className="text-[13px] text-ink-dim/60">—</span>}</td>
                        <td className="py-3 pl-2 pr-5 align-middle">
                          <div className="flex justify-end gap-1">
                            {r.phone ? (
                              <a href={`tel:${r.phone}`} aria-label={`${r.name} ကို ဖုန်းခေါ်မယ်`} title="ဖုန်းခေါ်မယ်" className="grid h-11 w-11 place-items-center rounded-xl text-ink-dim hover:bg-emerald-50 hover:text-emerald-700">
                                <Svg d={PHONE_ICON} />
                              </a>
                            ) : null}
                            <RowMenu r={r} onEdit={() => edit(r)} onDelete={() => setToDelete(r)} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <Pagination page={paged.page} pages={paged.pages} total={shown.length} size={PAGE} onChange={paged.setPage} anchorId="customers-top" noun="ယောက်" />
            </>
          )}
        </>
      )}

      {sheet ? <CustomerSheet initial={sheet === "new" ? null : sheet} onClose={() => setSheet(null)} openAfterCreate /> : null}
      {toDelete ? <ConfirmDeleteCustomer id={toDelete.id} name={toDelete.name} onClose={() => setToDelete(null)} /> : null}
    </div>
  );
}

/** Credit owed, linking straight to the list of bills it is on. */
function DueTag({ r }: { r: CustomerRow }) {
  const m = useMoney();
  return (
    <Link
      href={`/app/customers/${r.id}#owed`}
      aria-label={`${r.name} — အကြွေး ${m.amt(r.due)}၊ ပြေစာ ${r.dueBills} စောင် ကြည့်မယ်`}
      title="ဘယ်ပြေစာတွေလဲ ကြည့်မယ်"
      className="group relative z-10 inline-flex min-h-11 items-center"
    >
      <span className="num inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-amber-50 px-2 py-1 text-[12.5px] font-bold leading-[1.5] text-amber-800 ring-1 ring-amber-200/70 group-hover:bg-amber-100">
        <Svg d="M12 7v5l3 2M12 21a9 9 0 100-18 9 9 0 000 18z" className="h-3.5 w-3.5" />
        {m.fmt(r.due)}
        <span className="font-semibold text-amber-700/80">· {r.dueBills} စောင်</span>
        <Svg d="M9 6l6 6-6 6" className="h-3 w-3" />
      </span>
    </Link>
  );
}

function RowMenu({ r, onEdit, onDelete }: { r: CustomerRow; onEdit: () => void; onDelete: () => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const id = `cmenu-${r.id}`;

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

  const item = "flex h-11 w-full items-center gap-2.5 rounded-xl px-3 text-left text-[14px] font-medium hover:bg-[#f6f4f5]";
  const pick = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`${r.name} နောက်ထပ်`}
        title="နောက်ထပ်"
        className={`grid h-11 w-11 place-items-center rounded-xl text-ink-dim transition-colors hover:bg-[#f4f1f2] hover:text-pink-950 ${open ? "bg-[#f4f1f2] text-pink-950" : ""}`}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
          <circle cx="5" cy="12" r="1.7" />
          <circle cx="12" cy="12" r="1.7" />
          <circle cx="19" cy="12" r="1.7" />
        </svg>
      </button>
      {open ? (
        <div id={id} role="menu" className="fade-in absolute right-0 top-12 z-30 w-48 rounded-2xl bg-white p-1.5 shadow-[0_12px_32px_-8px_rgba(20,16,18,.25)] ring-1 ring-black/[.07]">
          <Link role="menuitem" href={`/app/customers/${r.id}`} className={item}>
            <Svg d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 15a3 3 0 100-6 3 3 0 000 6z" />
            အသေးစိတ်
          </Link>
          <button role="menuitem" type="button" onClick={pick(onEdit)} className={item}>
            <Svg d={EDIT_ICON} />
            ပြင်မယ်
          </button>
          <div className="my-1 h-px bg-black/[.06]" aria-hidden />
          <button role="menuitem" type="button" onClick={pick(onDelete)} className={`${item} text-red-600 hover:bg-red-50`}>
            <Svg d={TRASH_ICON} />
            ဖျက်မယ်
          </button>
        </div>
      ) : null}
    </div>
  );
}
