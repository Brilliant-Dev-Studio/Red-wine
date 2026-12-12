"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, useTransition } from "react";
import { Pagination } from "@/app/_components/ui/pagination";
import { usePaged } from "@/app/_components/ui/use-paged";
import { Spinner } from "@/app/_components/ui/spinner";
import type { ShopStatus } from "@/lib/db/shop-schema";
import { businessTypeLabel, healthLabel, healthOf, statusLabel, type Health } from "@/lib/shop-labels";
import type { ShopRow } from "@/lib/shops-data";
import { setShopStatus } from "./actions";

type Filter = "all" | ShopStatus | "idle";

const PAGE = 20;

export function ShopsTable({ rows }: { rows: ShopRow[] }) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: rows.length, active: 0, demo: 0, suspended: 0, idle: 0 };
    for (const r of rows) {
      c[r.status]++;
      if (stopped(r)) c.idle++;
    }
    return c;
  }, [rows]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (filter === "all" || (filter === "idle" ? stopped(r) : r.status === filter)) &&
        (!needle || r.name.toLowerCase().includes(needle) || r.ownerEmail.includes(needle) || r.ownerName.toLowerCase().includes(needle)),
    );
  }, [rows, q, filter]);

  const paged = usePaged(shown, PAGE, `${q}|${filter}`);

  if (rows.length === 0) {
    return (
      <div className="rounded-3xl bg-white p-10 text-center ring-1 ring-black/[.06]">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-pink-50 text-pink-600">
          <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M3 9l1.5-5h15L21 9M4 9h16v11H4zM9 20v-6h6v6" />
          </svg>
        </span>
        <h2 className="mt-4 text-[18px]">ဆိုင် မရှိသေးပါ</h2>
        <p className="mt-1 text-[14.5px] text-ink-dim">အပေါ်က &ldquo;ဆိုင်အသစ်&rdquo; ကို နှိပ်ပြီး ပထမဆုံး ဆိုင်ကို ဖွင့်ပါ။</p>
      </div>
    );
  }

  const filters: [Filter, string][] = [
    ["all", "အားလုံး"],
    ["active", statusLabel.active],
    ["demo", statusLabel.demo],
    ["suspended", statusLabel.suspended],
    ["idle", "ရောင်းတာ ရပ်နေ"],
  ];

  return (
    <div id="shops-top" className="scroll-mt-24">
      {/* filters: one row above the list */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative md:w-80">
          <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-dim/60" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ဆိုင်နာမည် / email ရှာမယ်"
            aria-label="ဆိုင် ရှာမယ်"
            className="h-12 w-full rounded-full bg-white pl-11 pr-4 text-[16px] ring-1 ring-black/10 outline-none placeholder:text-ink-dim/45 focus:ring-2 focus:ring-pink-400"
          />
        </div>
        <div role="tablist" aria-label="Status filter" className="flex flex-wrap gap-1.5">
          {filters.map(([k, l]) => (
            <button
              key={k}
              role="tab"
              aria-selected={filter === k}
              type="button"
              onClick={() => setFilter(k)}
              className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-[14px] font-semibold transition-colors ${
                filter === k ? "bg-[#141012] text-white" : "bg-white text-ink-dim ring-1 ring-black/10 hover:text-pink-950"
              }`}
            >
              {l}
              <span className={`num rounded-full px-1.5 text-[12px] ${filter === k ? "bg-white/20" : "bg-[#f4f1f2]"}`}>{counts[k]}</span>
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="mt-6 rounded-3xl bg-white p-8 text-center text-[14.5px] text-ink-dim ring-1 ring-black/[.06]">ကိုက်တဲ့ ဆိုင် မရှိပါ။</p>
      ) : (
        <>
          {/* phone: cards */}
          <ul className="mt-4 space-y-3 md:hidden">
            {paged.items.map((r, i) => (
              <li key={r.id} className="relative rounded-3xl bg-white p-4 ring-1 ring-black/[.06] has-[[aria-expanded=true]]:z-20">
                <div className="flex items-start gap-3">
                  <span className="num w-5 shrink-0 pt-2.5 text-right text-[12.5px] text-ink-dim">{paged.offset + i + 1}</span>
                  <Avatar name={r.name} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/admin/shops/${r.id}`} className="block truncate text-[15.5px] font-semibold after:absolute after:inset-0 hover:text-pink-700">
                      {r.name}
                    </Link>
                    <p className="truncate text-[13px] text-ink-dim">
                      {r.branchOf ? <span className="font-semibold text-sky-800">ဆိုင်ခွဲ · {r.branchOf} · </span> : null}
                      {r.ownerEmail}
                    </p>
                  </div>
                  <StatusBadge status={r.status} trialEndsAt={r.trialEndsAt} />
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-black/[.06] pt-3">
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="text-[13px] text-ink-dim">
                      {businessTypeLabel[r.businessType]}
                    </span>
                    <HealthBadge row={r} />
                  </span>
                  <span className="relative z-10">
                    <RowActions id={r.id} status={r.status} name={r.name} />
                  </span>
                </div>
              </li>
            ))}
          </ul>

          {/* tablet + desktop: table */}
          <div className="mt-4 hidden rounded-3xl bg-white ring-1 ring-black/[.06] md:block">
            <table className="w-full text-left text-[14px]">
              <thead className="border-b border-black/[.06] text-[12.5px] text-ink-dim">
                <tr>
                  <th scope="col" className="w-12 py-3 pl-5 pr-1 text-right font-semibold">#</th>
                  <th className="px-3 py-3 font-semibold">ဆိုင်</th>
                  <th className="hidden px-3 py-3 font-semibold xl:table-cell">လုပ်ငန်း</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="hidden px-3 py-3 font-semibold lg:table-cell">ရောင်းအား</th>
                  <th className="hidden px-3 py-3 font-semibold xl:table-cell">ဖွင့်ခဲ့တဲ့ရက်</th>
                  <th className="px-5 py-3" aria-label="လုပ်ဆောင်ချက်" />
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[.05]">
                {paged.items.map((r, i) => (
                  <tr key={r.id} className="transition-colors hover:bg-[#fbf9fa]">
                    <td className="num w-12 py-3.5 pl-5 pr-1 text-right align-middle text-[13px] text-ink-dim">{paged.offset + i + 1}</td>
                    <td className="w-full max-w-0 px-3 py-3.5">
                      <div className="flex items-center gap-3">
                        <Avatar name={r.name} />
                        <div className="min-w-0">
                          <Link href={`/admin/shops/${r.id}`} className="block truncate font-semibold hover:text-pink-700 hover:underline">
                            {r.name}
                          </Link>
                          <p className="truncate text-[12.5px] text-ink-dim">
                            {r.branchOf ? <span className="font-semibold text-sky-800">ဆိုင်ခွဲ · {r.branchOf} · </span> : null}
                            {r.ownerName} · {r.ownerEmail}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="hidden whitespace-nowrap px-3 py-3.5 text-ink-dim xl:table-cell">{businessTypeLabel[r.businessType]}</td>
                    <td className="px-3 py-3.5">
                      <StatusBadge status={r.status} trialEndsAt={r.trialEndsAt} />
                    </td>
                    <td className="hidden px-3 py-3.5 lg:table-cell">
                      <HealthBadge row={r} />
                    </td>
                    <td className="num hidden whitespace-nowrap px-3 py-3.5 text-ink-dim xl:table-cell">{formatDate(r.createdAt)}</td>
                    <td className="px-5 py-3.5 text-right">
                      <RowActions id={r.id} status={r.status} name={r.name} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4">
            <Pagination page={paged.page} pages={paged.pages} total={shown.length} size={PAGE} onChange={paged.setPage} anchorId="shops-top" noun="ဆိုင်" />
          </div>
        </>
      )}
    </div>
  );
}

export function Avatar({ name }: { name: string }) {
  return (
    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-pink-50 text-[14px] font-bold text-pink-700">
      {Array.from(name)[0]?.toUpperCase()}
    </span>
  );
}

/** Open shops (not suspended) that went quiet or never sold. */
function stopped(r: ShopRow) {
  if (r.status === "suspended") return false;
  const h = healthOf(r).health;
  return h === "quiet" || h === "idle";
}

/* Usage from sales: icon + label + last-sale age, never colour alone. */
export function HealthBadge({ row }: { row: Pick<ShopRow, "lastSaleAt" | "createdAt" | "sales7"> }) {
  const { health, days } = healthOf(row);
  const style: Record<Health, { cls: string; d: string }> = {
    new: { cls: "bg-[#f4f1f2] text-ink-dim", d: "M12 5v14M5 12h14" },
    ok: { cls: "bg-emerald-50 text-emerald-800", d: "M4 17l5-5 4 4 7-8" },
    quiet: { cls: "bg-amber-50 text-amber-800", d: "M4 12h16" },
    idle: { cls: "bg-red-50 text-red-700", d: "M4 7l5 5 4-4 7 8" },
  };
  const when = days === null ? "မရောင်းရသေး" : days === 0 ? "ဒီနေ့" : `${days} ရက်က`;
  return (
    <span
      title={`နောက်ဆုံး ရောင်းတာ ${when} · ၇ ရက်အတွင်း ${row.sales7} ခု`}
      className={`inline-flex w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[12.5px] font-semibold ${style[health].cls}`}
    >
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={style[health].d} />
      </svg>
      {healthLabel[health]}
      <span className="num font-medium">· {health === "ok" ? `${row.sales7} ခု/၇ရက်` : when}</span>
    </span>
  );
}

function daysLeft(iso: string | null) {
  if (!iso) return null;
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000));
}

/* Status: reserved colours, always icon + label, never colour alone. */
export function StatusBadge({ status, trialEndsAt }: { status: ShopStatus; trialEndsAt: string | null }) {
  const style: Record<ShopStatus, { cls: string; d: string }> = {
    active: { cls: "bg-emerald-50 text-emerald-800", d: "M5 12.5l4.5 4.5L19 7.5" },
    demo: { cls: "bg-amber-50 text-amber-800", d: "M12 7v5l3 2M12 21a9 9 0 100-18 9 9 0 000 18z" },
    suspended: { cls: "bg-red-50 text-red-700", d: "M6 6l12 12M18 6L6 18" },
  };
  const left = status === "demo" ? daysLeft(trialEndsAt) : null;
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[12.5px] font-semibold ${style[status].cls}`}>
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={style[status].d} />
      </svg>
      {statusLabel[status]}
      {left !== null ? <span className="num font-medium">· {left === 0 ? "ကုန်ပြီ" : `${left} ရက်`}</span> : null}
    </span>
  );
}

/* Row actions: "view" is the main one; the rest sit in a ⋯ menu so a shop
   can't be suspended by a stray tap in a long list. */
function RowActions({ id, status, name }: { id: string; status: ShopStatus; name: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const suspend = status !== "suspended";

  // Close on outside tap and Escape; arrow keys move between items.
  useEffect(() => {
    if (!open) return;
    const items = () => Array.from(wrap.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? []);
    items()[0]?.focus();
    const onDown = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const list = items();
        const i = list.indexOf(document.activeElement as HTMLElement);
        list[(i + (e.key === "ArrowDown" ? 1 : list.length - 1)) % list.length]?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function toggleStatus() {
    setOpen(false);
    if (suspend && !confirm(`${name} ကို ပိတ်မှာ သေချာလား? ပိုင်ရှင် login ဝင်လို့ မရတော့ပါ။`)) return;
    start(async () => {
      await setShopStatus(id, suspend ? "suspended" : "active");
      router.refresh();
    });
  }

  const item = "flex h-11 w-full items-center gap-2.5 rounded-xl px-3 text-left text-[14px] font-medium outline-none hover:bg-[#f4f1f2] focus-visible:bg-[#f4f1f2]";
  const icon = (d: string) => (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0 text-ink-dim" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );

  return (
    <div ref={wrap} className="relative inline-flex items-center gap-1.5">
      <Link
        href={`/admin/shops/${id}`}
        aria-label={`${name} ကြည့်မယ်`}
        title="ကြည့်မယ်"
        className="inline-flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[13.5px] font-semibold ring-1 ring-black/10 transition-colors hover:bg-[#f4f1f2] md:w-11 md:px-0 xl:w-auto xl:px-4"
      >
        <span className="md:hidden xl:inline">ကြည့်မယ်</span>
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M9 6l6 6-6 6" />
        </svg>
      </Link>
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen((o) => !o)}
        disabled={pending}
        aria-busy={pending}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`${name} — နောက်ထပ် လုပ်ဆောင်ချက်`}
        title="နောက်ထပ်"
        className="grid h-11 w-11 place-items-center rounded-full text-ink-dim ring-1 ring-black/10 transition-colors hover:bg-[#f4f1f2] hover:text-pink-950 disabled:cursor-wait"
      >
        {pending ? (
          <Spinner className="h-4 w-4" />
        ) : (
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
            <circle cx="5" cy="12" r="1.8" />
            <circle cx="12" cy="12" r="1.8" />
            <circle cx="19" cy="12" r="1.8" />
          </svg>
        )}
      </button>

      {open ? (
        <div
          id={menuId}
          role="menu"
          aria-label={name}
          className="absolute right-0 top-full z-30 mt-2 w-60 rounded-2xl bg-white p-1.5 text-left text-pink-950 shadow-[0_18px_40px_-14px_rgba(28,4,16,.35)] ring-1 ring-black/[.08]"
        >
          <Link role="menuitem" href={`/admin/shops/${id}`} className={item} onClick={() => setOpen(false)}>
            {icon("M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z")}
            အသေးစိတ် ကြည့်မယ်
          </Link>
          <Link role="menuitem" href={`/admin/shops/${id}#owner`} className={item} onClick={() => setOpen(false)}>
            {icon("M15 7a4 4 0 11-3.9 4.9L4 19v2h3v-2h2v-2h2l1.1-1.1A4 4 0 0115 7z")}
            Login / password
          </Link>
          <a role="menuitem" href={`/admin/shops/${id}/export`} download className={item} onClick={() => setOpen(false)}>
            {icon("M12 4v11M7 10l5 5 5-5M5 20h14")}
            Data export
          </a>
          <div role="separator" className="my-1 h-px bg-black/[.06]" />
          <button
            type="button"
            role="menuitem"
            onClick={toggleStatus}
            className={`${item} ${suspend ? "text-red-700 hover:bg-red-50 focus-visible:bg-red-50" : "text-emerald-700 hover:bg-emerald-50 focus-visible:bg-emerald-50"}`}
          >
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d={suspend ? "M7 11V8a5 5 0 0110 0v3M5 11h14v10H5z" : "M7 11V8a5 5 0 019.6-2M5 11h14v10H5z"} />
            </svg>
            {suspend ? "ဆိုင် ပိတ်မယ်" : "ဆိုင် ပြန်ဖွင့်မယ်"}
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function StatusAction({ id, status, name }: { id: string; status: ShopStatus; name: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const suspend = status !== "suspended";

  function run() {
    if (suspend && !confirm(`${name} ကို ပိတ်မှာ သေချာလား? ပိုင်ရှင် login ဝင်လို့ မရတော့ပါ။`)) return;
    start(async () => {
      await setShopStatus(id, suspend ? "suspended" : "active");
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      onClick={run}
      disabled={pending}
      aria-busy={pending}
      className={`inline-flex h-11 min-w-[6.5rem] items-center justify-center gap-2 rounded-full px-4 text-[13.5px] font-semibold transition-colors disabled:cursor-wait disabled:opacity-70 ${
        suspend ? "text-red-700 ring-1 ring-red-200 hover:bg-red-50" : "bg-emerald-600 text-white hover:bg-emerald-700"
      }`}
    >
      {pending ? <Spinner /> : null}
      {suspend ? "ပိတ်မယ်" : "ပြန်ဖွင့်မယ်"}
    </button>
  );
}

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Yangon", day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));
}
