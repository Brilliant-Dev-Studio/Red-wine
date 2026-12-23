import { canEditOrder } from "@/lib/permissions";
import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { DateRangePicker } from "@/app/_components/date-range-picker";
import { MethodMark } from "@/app/_components/payment-method";
import { Icon3D, type Icon3DName } from "@/app/_components/ui/icon-3d";
import { Pagination } from "@/app/_components/ui/pagination";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { fmtYmd, parseRange, presetLabel, type DateRange } from "@/lib/date-range";
import { ItemThumb } from "@/app/_components/ui/item-thumb";
import { getOpenPending, type PendingOrder } from "@/lib/pending-data";
import { getOrders, PAGE_SIZE, parseOrderFilters, type OrderFilters, type OrderRow } from "@/lib/orders-data";
import type { Money } from "@/lib/currency";
import { shopMoney } from "@/lib/shop-settings";
import { has, requireShop } from "@/lib/session";
import { RowActions } from "./row-actions";
import { Status } from "./status";
import { OrdersToolbar } from "./toolbar";

export const metadata: Metadata = { title: "အော်ဒါများ — EasyPOS" };

type SP = Record<string, string | string[] | undefined>;

export default function OrdersPage({ searchParams }: PageProps<"/app/orders">) {
  return (
    <Suspense fallback={<OrdersSkeleton />}>
      <OrdersData searchParams={searchParams} />
    </Suspense>
  );
}

/** The range part of the query string, kept when filters change. */
function rangeQs(r: DateRange) {
  return r.preset === "custom" ? `from=${r.from}&to=${r.to}` : `range=${r.preset}`;
}
function href(r: DateRange, f: OrderFilters, patch: Partial<OrderFilters>) {
  const n = { ...f, ...patch };
  const qs = new URLSearchParams(rangeQs(r));
  if (n.q) qs.set("q", n.q);
  if (n.status !== "all") qs.set("status", n.status);
  if (n.method !== "all") qs.set("method", n.method);
  if (n.page > 1) qs.set("page", String(n.page));
  return `/app/orders?${qs}`;
}

async function OrdersData({ searchParams }: { searchParams: Promise<SP> }) {
  const { shop, actor } = await requireShop();
  const m = shopMoney(shop);
  const sp = await searchParams;
  // Orders open on today; the dashboard's default (30 days) is too long for a till.
  const range = parseRange(sp.range || sp.from ? sp : { range: "today" });
  const f = parseOrderFilters(sp);
  const [{ rows, summary, pages }, held] = await Promise.all([getOrders(shop.id, range, f), getOpenPending(shop.id)]);
  const multiDay = range.from !== range.to;
  const period = range.preset === "custom" ? `${fmtYmd(range.from)} – ${fmtYmd(range.to)}` : presetLabel[range.preset];
  const filtered = !!(f.q || f.status !== "all" || f.method !== "all");

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[22px] leading-snug sm:text-[24px]">အော်ဒါများ</h1>
          <p className="num text-[13px] text-ink-dim">
            {period} · {summary.orders} ခု{filtered ? " (စစ်ထားတယ်)" : ""}
          </p>
        </div>
        <DateRangePicker value={range} />
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Tile icon="clipboard" tint="bg-sky-50" label="အော်ဒါ" value={String(summary.orders)} unit="ခု" sub={`ပစ္စည်း ${summary.items} ခု`} />
        <Tile icon="money-bag" tint="bg-pink-50" label="ရောင်းရငွေ" value={m.fmt(summary.revenue)} unit={m.unit} sub={has(actor, "viewCost") ? `အမြတ် ${m.fmt(summary.profit)}` : undefined} />
        <Tile icon="chart-up" tint="bg-violet-50" label="ပျမ်းမျှ / အော်ဒါ" value={m.fmt(summary.orders ? Math.round(summary.revenue / summary.orders) : 0)} unit={m.unit} />
        <Tile icon="credit-card" tint="bg-amber-50" label="အကြွေးနဲ့ ရောင်း" value={m.fmt(summary.due)} unit={m.unit} sub={`${summary.dueCount} ခု`} />
      </div>

      {held.length ? <PendingOrders bills={held} m={m} /> : null}

      <OrdersToolbar key={`${f.q}|${f.status}|${f.method}`} base={rangeQs(range)} filters={f} />

      {rows.length === 0 ? (
        <div className="grid place-items-center rounded-3xl bg-white px-6 py-14 text-center ring-1 ring-black/[.06]">
          <Icon3D name="memo" size={56} />
          <p className="mt-3 text-[16px] font-semibold">{filtered ? "ကိုက်တဲ့ အော်ဒါ မရှိပါ" : `${period} အော်ဒါ မရှိသေးပါ`}</p>
          {filtered ? (
            <Link href={href(range, f, { q: "", status: "all", method: "all", page: 1 })} className="mt-3 inline-flex h-11 items-center rounded-full px-4 text-[14px] font-semibold text-pink-700 ring-1 ring-pink-200 hover:bg-pink-50">
              Filter ဖယ်မယ်
            </Link>
          ) : (
            <Link href="/app/pos" className="btn-primary mt-4 inline-flex h-11 items-center rounded-full px-5 text-[14px] font-semibold">
              ရောင်းမယ်
            </Link>
          )}
        </div>
      ) : (
        <section aria-label="အော်ဒါ စာရင်း" className="rounded-3xl bg-white ring-1 ring-black/[.06]">
          {/* header (md+) */}
          <div className={`hidden items-center gap-3 rounded-t-3xl border-b border-black/[.06] bg-[#faf8f9] px-5 py-3 text-[12.5px] font-semibold text-ink-dim md:grid ${COLS}`}>
            <span className="col-span-2">ဖောက်သည် · ပစ္စည်း</span>
            <span className="hidden xl:block">ပြေစာ · အချိန်</span>
            <span className="hidden xl:block">ငွေပေးချေမှု</span>
            <span className="text-right">စုစုပေါင်း</span>
            <span>အခြေအနေ</span>
            <span className="sr-only">လုပ်ဆောင်ချက်</span>
          </div>
          <ol className="divide-y divide-black/[.05]">
            {rows.map((r) => (
              <li key={r.id}>
                <Row canEdit={canEditOrder(actor.perms)} r={r} multiDay={multiDay} m={m} />
              </li>
            ))}
          </ol>
        </section>
      )}

      <Pagination page={f.page} pages={pages} total={summary.orders} size={PAGE_SIZE} href={(n) => href(range, f, { page: n })} noun="အော်ဒါ" />
    </div>
  );
}

const clock = (d: Date) => d.toLocaleTimeString("en-US", { timeZone: "Asia/Yangon", hour: "numeric", minute: "2-digit" });
const day = (d: Date) => d.toLocaleDateString("en-GB", { timeZone: "Asia/Yangon", day: "numeric", month: "short" });

/** Row grid: phone = thumb | who | total | ⋯ ; md adds status ; xl adds receipt and payment columns. */
const COLS = "md:grid-cols-[3.25rem_minmax(0,1fr)_7.5rem_7rem_2.75rem] lg:grid-cols-[3.25rem_minmax(0,1fr)_7.5rem_7rem_6.25rem] xl:grid-cols-[3.25rem_minmax(0,1fr)_8rem_6.5rem_7.5rem_7rem_6.25rem]";

function Row({ r, multiDay, m, canEdit }: { canEdit: boolean; r: OrderRow; multiDay: boolean; m: Money }) {
  const no = r.receiptNo ? `#${String(r.receiptNo).padStart(5, "0")}` : "—";
  const who = r.customer ?? "ဧည့်သည်";
  const when = `${multiDay ? `${day(r.at)}, ` : ""}${clock(r.at)}`;
  const methods = r.methods.length ? (
    <span className="inline-flex items-center gap-1">
      {r.methods.map((m) => (
        <MethodMark key={m} id={m} size={22} />
      ))}
      {r.tip ? <span className="num rounded-full bg-violet-50 px-1.5 text-[11.5px] font-semibold text-violet-800">tip</span> : null}
    </span>
  ) : null;
  return (
    <div className={`group relative grid grid-cols-[3rem_minmax(0,1fr)_auto_2.75rem] items-center gap-x-3 px-3.5 py-3 transition-colors hover:bg-[#fcf8f9] sm:px-4 md:px-5 ${COLS}`}>
      {/* whole row opens the order; actions sit above this link */}
      <Link href={`/app/orders/${r.id}`} aria-label={`ပြေစာ ${no} · ${who} · ${m.amt(r.total)}`} className="absolute inset-0 rounded-[inherit] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-pink-500" />

      <Thumbs imgs={r.imgs ?? []} name={r.names || who} count={r.items} />

      <span className="pointer-events-none min-w-0">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate text-[15px] font-semibold leading-[1.5] group-hover:text-pink-800">{who}</span>
          <span className="num shrink-0 rounded-md bg-pink-50 px-1.5 text-[12px] font-bold leading-[1.6] text-pink-800 xl:hidden">{no}</span>
        </span>
        <span className="block truncate text-[13px] leading-[1.6] text-ink-dim" title={r.names || undefined}>
          {r.names || `${r.items} ခု`}
        </span>
        <span className="mt-0.5 flex items-center gap-2 text-[12px] text-ink-dim xl:hidden">
          <span className="num whitespace-nowrap">{when}</span>
          {methods}
        </span>
      </span>

      {/* xl: receipt + time, payment */}
      <span className="pointer-events-none hidden min-w-0 xl:block">
        <span className="num block text-[14px] font-bold text-pink-800">{no}</span>
        <span className="num block text-[12.5px] text-ink-dim">{when}</span>
      </span>
      <span className="pointer-events-none hidden xl:block">{methods ?? <span className="text-[13px] text-ink-dim">—</span>}</span>

      <span className="pointer-events-none text-right">
        <span className="num block text-[16px] font-bold leading-[1.4]">{m.fmt(r.total)}</span>
        {r.discount ? <span className="num block text-[12px] text-emerald-700">− {m.fmt(r.discount)}</span> : null}
        <span className="mt-1 block md:hidden">
          <Status due={r.due} m={m} />
        </span>
      </span>
      <span className="pointer-events-none hidden md:block">
        <Status due={r.due} m={m} />
      </span>

      <RowActions canEdit={canEdit} id={r.id} no={no} />
    </div>
  );
}

/** Up to two product pictures, the second peeking out behind, with the piece count. */
function Thumbs({ imgs, name, count }: { imgs: string[]; name: string; count: number }) {
  const two = imgs.length > 1;
  return (
    <span className="pointer-events-none relative block h-12 w-12 shrink-0" aria-hidden>
      {two ? <ItemThumb src={imgs[1]} name={name.slice(1) || name} size={38} className="absolute right-0 top-0 rounded-xl opacity-80 ring-2 ring-white" /> : null}
      <ItemThumb src={imgs[0] ?? null} name={name} size={two ? 40 : 48} className="absolute bottom-0 left-0 rounded-xl shadow-[0_2px_6px_-2px_rgba(20,16,18,.25)] ring-2 ring-white" />
      {count > 1 ? (
        <span className="num absolute -bottom-1 -right-1 min-w-[1.4rem] rounded-full bg-[#141012] px-1 text-center text-[11px] font-bold leading-[1.5] text-white ring-2 ring-white">
          {count > 99 ? "99+" : count}
        </span>
      ) : null}
    </span>
  );
}

function ago(min: number) {
  if (min < 1) return "အခုလေး";
  if (min < 60) return `${min} မိနစ်က`;
  if (min < 60 * 24) return `${Math.floor(min / 60)} နာရီက`;
  return `${Math.floor(min / 1440)} ရက်က`;
}

/** Bills on hold at the till: not sales yet (no revenue), open them to change or pay. */
function PendingOrders({ bills, m }: { bills: PendingOrder[]; m: Money }) {
  const sum = bills.reduce((t, b) => t + b.total, 0);
  return (
    <section aria-labelledby="pending-orders" className="rounded-3xl bg-amber-50/60 p-4 ring-1 ring-amber-200/70 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white">
          <Icon3D name="hourglass" size={28} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="pending-orders" className="text-[16px] font-semibold">
            Pending — ငွေမရှင်းရသေး <span className="num ml-1 rounded-full bg-amber-500 px-2 py-0.5 text-[12.5px] font-bold text-white">{bills.length}</span>
          </h2>
          <p className="num text-[12.5px] text-amber-900/80">စုစုပေါင်း {m.amt(sum)} · ရောင်းရငွေထဲ မပါသေးပါ</p>
        </div>
        <Link href="/app/pos" className="inline-flex h-11 items-center whitespace-nowrap rounded-full px-3 text-[13.5px] font-semibold text-amber-900 hover:bg-white">
          POS သို့ →
        </Link>
      </div>
      <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
        {bills.map((b) => (
          <li key={b.id}>
            <Link
              href={`/app/pos?pending=${b.id}`}
              className="flex h-full items-center gap-3 rounded-2xl bg-white px-3 py-2.5 ring-1 ring-black/[.05] transition-colors hover:ring-amber-300"
            >
              <span className="relative shrink-0">
                <ItemThumb src={b.imgs[0] ?? null} name={b.names || "P"} size={44} className="rounded-xl ring-1 ring-black/[.05]" />
                <span className="num absolute -bottom-1 -left-1 rounded-md bg-amber-500 px-1 text-[11px] font-bold leading-[1.5] text-white ring-2 ring-white">P-{b.number}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-semibold">{b.who ?? "ဧည့်သည်"}</span>
                <span className="block truncate text-[12.5px] leading-[1.6] text-ink-dim" title={b.names}>
                  {b.names || `${b.items} ခု`}
                </span>
                <span className={`block truncate text-[12px] ${b.minutesAgo >= 1440 ? "font-semibold text-red-700" : "text-ink-dim"}`}>
                  {ago(b.minutesAgo)}
                  {b.createdBy ? ` · ${b.createdBy}` : ""}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="num block text-[15px] font-bold">{m.fmt(b.total)}</span>
                <span className="block text-[12px] font-semibold text-amber-800">ဖွင့်မယ်</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Tile({ icon, tint, label, value, unit, sub }: { icon: Icon3DName; tint: string; label: string; value: string; unit: string; sub?: string }) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-3xl bg-white p-4 ring-1 ring-black/[.06]">
      <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${tint}`}>
        <Icon3D name={icon} size={32} />
      </span>
      <div className="min-w-0">
        <p className="truncate text-[12.5px] text-ink-dim">{label}</p>
        <p className="num truncate text-[19px] font-bold leading-tight sm:text-[21px]">
          {value} <span className="text-[12px] font-semibold text-ink-dim">{unit}</span>
        </p>
        {sub ? <p className="num truncate text-[12px] text-ink-dim">{sub}</p> : null}
      </div>
    </div>
  );
}

function OrdersSkeleton() {
  return (
    <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-11 w-40 rounded-xl" />
        <Skeleton className="h-12 w-80 max-w-full rounded-2xl" />
      </div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[92px] rounded-3xl" />
        ))}
      </div>
      <Skeleton className="h-12 w-full rounded-2xl" />
      <div className="space-y-px overflow-hidden rounded-3xl bg-white ring-1 ring-black/[.06]">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-[68px] rounded-none" />
        ))}
      </div>
    </div>
  );
}
