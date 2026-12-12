import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Icon3D, type Icon3DName } from "@/app/_components/ui/icon-3d";
import { ItemThumb } from "@/app/_components/ui/item-thumb";
import { Pagination } from "@/app/_components/ui/pagination";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { STOCK_REASONS, type StockReason } from "@/lib/db/schema";
import { getMoves, getStock, MOVES_PAGE, type MoveRow } from "@/lib/inventory-data";
import type { Money } from "@/lib/currency";
import { has, requireShop } from "@/lib/session";
import { shopMoney } from "@/lib/shop-settings";
import { REASONS } from "./reasons";
import { StockView } from "./stock-view";

export const metadata: Metadata = { title: "ကုန်လက်ကျန် — EasyPOS" };

type SP = Record<string, string | string[] | undefined>;
const one = (sp: SP, k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : sp[k]) ?? "";

export default function InventoryPage({ searchParams }: PageProps<"/app/inventory">) {
  return (
    <Suspense fallback={<InventorySkeleton />}>
      <Inventory searchParams={searchParams} />
    </Suspense>
  );
}

async function Inventory({ searchParams }: { searchParams: Promise<SP> }) {
  const { shop, actor } = await requireShop({ perm: "inventory" });
  const showCost = has(actor, "viewCost");
  const money = shopMoney(shop);
  const sp = await searchParams;
  const tab = one(sp, "tab") === "moves" ? "moves" : "stock";
  const r = one(sp, "reason");
  const reason: StockReason | "all" = (STOCK_REASONS as readonly string[]).includes(r) ? (r as StockReason) : "all";
  const page = Math.max(1, Math.min(1000, Number(one(sp, "page")) || 1));

  const [all, allMoves] = await Promise.all([getStock(shop.id), tab === "moves" ? getMoves(shop.id, page, reason) : null]);
  // Without "viewCost" buying costs never reach the browser.
  const rows = showCost ? all : all.map((x) => ({ ...x, cost: 0 }));
  const moves = showCost || !allMoves ? allMoves : { ...allMoves, rows: allMoves.rows.map((m) => ({ ...m, unitCost: null })) };

  const value = rows.reduce((t, x) => t + Math.max(0, x.stock) * x.cost, 0);
  const retail = rows.reduce((t, x) => t + Math.max(0, x.stock) * x.price, 0);
  const units = rows.reduce((t, x) => t + Math.max(0, x.stock), 0);
  const out = rows.filter((x) => x.stock <= 0).length;
  const low = rows.filter((x) => x.stock > 0 && x.stock <= x.lowAt).length;

  return (
    <div id="inventory-top" className="scroll-mt-24 space-y-4 sm:space-y-5">
      <div className="min-w-0">
        <h1 className="text-[clamp(1.3rem,2.4vw,1.7rem)] leading-normal">ကုန်လက်ကျန်</h1>
        <p className="text-[13.5px] text-ink-dim">
          ပစ္စည်း <span className="num font-semibold text-pink-950">{rows.length}</span> မျိုး · ဝင်၊ ထွက်၊ စာရင်းစစ် အားလုံး ဒီမှာ
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {showCost ? <Tile icon="money-bag" tint="bg-pink-50" label="Stock တန်ဖိုး (ဝယ်ဈေး)" value={money.fmt(value)} unit={money.unit} /> : <Tile icon="package" tint="bg-pink-50" label="Stock ရှိတာ" value={fmtQty(units)} unit="ခု" />}
        <Tile icon="chart-up" tint="bg-emerald-50" label="ရောင်းရင် ရမယ့်ငွေ" value={money.fmt(retail)} unit={money.unit} sub={showCost && retail > value ? `အမြတ် ${money.fmt(retail - value)}` : undefined} />
        <Tile icon="warning" tint="bg-amber-50" label="နည်းနေပြီ" value={String(low)} unit="မျိုး" />
        <Tile icon="alarm" tint="bg-red-50" label="ကုန်ပြီ" value={String(out)} unit="မျိုး" />
      </div>

      <nav aria-label="ကုန်လက်ကျန်" className="inline-grid grid-cols-2 gap-1 rounded-2xl bg-white p-1 ring-1 ring-black/[.07]">
        {(
          [
            ["stock", "လက်ကျန်", "/app/inventory"],
            ["moves", "ဝင်/ထွက် မှတ်တမ်း", "/app/inventory?tab=moves"],
          ] as const
        ).map(([id, label, href]) => (
          <Link
            key={id}
            href={href}
            aria-current={tab === id ? "page" : undefined}
            className={`grid h-11 place-items-center whitespace-nowrap rounded-xl px-4 text-[14px] font-semibold transition-colors ${tab === id ? "bg-[#141012] text-white" : "text-ink-dim hover:text-pink-950"}`}
          >
            {label}
          </Link>
        ))}
      </nav>

      {tab === "stock" ? <StockView rows={rows} showCost={showCost} /> : <Moves data={moves!} reason={reason} page={page} money={money} />}
    </div>
  );
}

/* ---------- history ---------- */

function Moves({ data, reason, page, money }: { data: Awaited<ReturnType<typeof getMoves>>; reason: StockReason | "all"; page: number; money: Money }) {
  const href = (r: StockReason | "all", p = 1) => {
    const qs = new URLSearchParams({ tab: "moves" });
    if (r !== "all") qs.set("reason", r);
    if (p > 1) qs.set("page", String(p));
    return `/app/inventory?${qs}`;
  };
  return (
    <div className="space-y-4">
      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {(["all", ...STOCK_REASONS] as const).map((k) => (
          <Link
            key={k}
            href={href(k)}
            scroll={false}
            aria-current={reason === k ? "true" : undefined}
            className={`inline-flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[13.5px] font-semibold transition-colors ${
              reason === k ? "bg-[#141012] text-white" : "bg-white text-ink-dim ring-1 ring-black/10 hover:text-pink-950"
            }`}
          >
            {k === "all" ? "အားလုံး" : REASONS[k].label}
          </Link>
        ))}
      </div>

      {data.rows.length === 0 ? (
        <div className="grid place-items-center rounded-3xl bg-white px-6 py-14 text-center ring-1 ring-black/[.06]">
          <Icon3D name="clipboard" size={56} />
          <h2 className="mt-3 text-[18px]">မှတ်တမ်း မရှိသေးပါ</h2>
          <p className="mt-1 max-w-sm text-[14px] leading-[1.6] text-ink-dim">ကုန်ဝင်တာ၊ ထွက်တာ၊ ရောင်းတာ အားလုံး ဒီမှာ အလိုလို မှတ်ပါမယ်။</p>
        </div>
      ) : (
        <>
          {/* phone */}
          <ul className="space-y-2 md:hidden">
            {data.rows.map((m) => (
              <li key={m.id} className="flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-black/[.06]">
                <ItemThumb src={m.imageUrl} name={m.name} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14.5px] font-semibold leading-[1.5]">
                    {m.name}
                    {m.variant ? <span className="font-normal text-ink-dim"> · {m.variant}</span> : null}
                  </p>
                  <div className="mt-0.5 flex items-center gap-1.5">
                    <ReasonBadge reason={m.reason} />
                    <span className="num truncate text-[12px] text-ink-dim">{when(m.at)}</span>
                  </div>
                </div>
                <Change m={m} />
              </li>
            ))}
          </ul>

          {/* md+ */}
          <div className="hidden rounded-3xl bg-white ring-1 ring-black/[.06] md:block">
            <table className="w-full table-fixed text-left">
              <thead className="text-[12px] font-semibold text-ink-dim">
                <tr className="border-b border-black/[.06] [&>th]:bg-[#faf8f9] [&>th]:py-3 [&>th:first-child]:rounded-tl-3xl [&>th:last-child]:rounded-tr-3xl">
                  <th scope="col" className="w-36 pl-5 pr-3">
                    အချိန်
                  </th>
                  <th scope="col" className="px-3">
                    ပစ္စည်း
                  </th>
                  <th scope="col" className="w-32 px-3">
                    အကြောင်းရင်း
                  </th>
                  <th scope="col" className="hidden w-48 px-3 lg:table-cell">
                    မှတ်ချက်
                  </th>
                  <th scope="col" className="w-32 pl-3 pr-5 text-right">
                    အဝင်/အထွက်
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[.05]">
                {data.rows.map((m) => (
                  <tr key={m.id} className="hover:bg-[#fcf8fa]">
                    <td className="num py-3 pl-5 pr-3 align-middle text-[12.5px] leading-[1.5] text-ink-dim">{when(m.at)}</td>
                    <td className="px-3 py-3 align-middle">
                      <div className="flex items-center gap-3">
                        <ItemThumb src={m.imageUrl} name={m.name} size={40} />
                        <div className="min-w-0">
                          <p className="truncate text-[14.5px] font-semibold leading-[1.5]">{m.name}</p>
                          <p className="truncate text-[12px] leading-[1.5] text-ink-dim">{m.variant ?? m.unit}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 align-middle">
                      <ReasonBadge reason={m.reason} />
                    </td>
                    <td className="hidden px-3 py-3 align-middle text-[12.5px] leading-[1.5] text-ink-dim lg:table-cell">
                      <p className="truncate">
                        {m.unitCost !== null ? <span className="num">ဝယ်ဈေး {money.fmt(m.unitCost)} · </span> : null}
                        {m.saleId ? (
                          <Link href={`/app/orders/${m.saleId}`} className="font-semibold text-pink-700 hover:underline">
                            အော်ဒါ ကြည့်မယ်
                          </Link>
                        ) : (
                          (m.note ?? (m.unitCost === null ? "—" : ""))
                        )}
                      </p>
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right align-middle">
                      <Change m={m} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination page={page} pages={data.pages} total={data.total} size={MOVES_PAGE} href={(n) => href(reason, n)} noun="ကြိမ်" />
        </>
      )}
    </div>
  );
}

/** Stock counts — not money. */
const fmtQty = (n: number) => new Intl.NumberFormat("en-US").format(n);

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Yangon", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

function Change({ m }: { m: MoveRow }) {
  const up = m.change > 0;
  return (
    <div className="shrink-0 text-right">
      <p className={`num whitespace-nowrap text-[15px] font-bold leading-[1.5] ${m.change === 0 ? "text-ink-dim" : up ? "text-emerald-700" : "text-red-600"}`}>
        {m.change > 0 ? "+" : m.change < 0 ? "−" : "±"}
        {fmtQty(Math.abs(m.change))}
      </p>
      <p className="num whitespace-nowrap text-[11.5px] text-ink-dim">
        ကျန် {fmtQty(m.after)} {m.unit}
      </p>
    </div>
  );
}

function ReasonBadge({ reason }: { reason: StockReason }) {
  const r = REASONS[reason];
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-0.5 text-[12px] font-semibold leading-[1.5] ${r.tone}`}>
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={r.icon} />
      </svg>
      {r.label}
    </span>
  );
}

function Tile({ icon, tint, label, value, unit, sub }: { icon: Icon3DName; tint: string; label: string; value: string; unit: string; sub?: string }) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-3xl bg-white p-4 ring-1 ring-black/[.06]">
      <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${tint}`}>
        <Icon3D name={icon} size={32} />
      </span>
      <div className="min-w-0">
        <p className="truncate text-[12.5px] leading-[1.5] text-ink-dim">{label}</p>
        <p className="num truncate text-[19px] font-bold leading-tight sm:text-[21px]">
          {value} <span className="text-[12px] font-semibold text-ink-dim">{unit}</span>
        </p>
        {sub ? <p className="num truncate text-[12px] text-emerald-700">{sub}</p> : null}
      </div>
    </div>
  );
}

function InventorySkeleton() {
  return (
    <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="space-y-4 sm:space-y-5">
      <div className="space-y-1.5">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-4 w-64" />
      </div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[84px] rounded-3xl" />
        ))}
      </div>
      <Skeleton className="h-[52px] w-72 rounded-2xl" />
      <Skeleton className="h-12 w-full rounded-2xl" />
      <div className="space-y-2 md:hidden">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-[76px] w-full rounded-2xl" />
        ))}
      </div>
      <div className="hidden space-y-px overflow-hidden rounded-3xl md:block">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-[68px] w-full rounded-none" />
        ))}
      </div>
    </div>
  );
}
