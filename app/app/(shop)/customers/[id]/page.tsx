import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Icon3D, type Icon3DName } from "@/app/_components/ui/icon-3d";
import { ItemThumb } from "@/app/_components/ui/item-thumb";
import { Pagination } from "@/app/_components/ui/pagination";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { CUSTOMER_ORDERS_PAGE, getCustomer } from "@/lib/customers-data";
import type { Money } from "@/lib/currency";
import { has, requireShop } from "@/lib/session";
import { shopMoney } from "@/lib/shop-settings";
import { Status } from "../../orders/status";
import { ago, Avatar, PHONE_ICON, Svg } from "../bits";
import { DetailActions } from "./detail-actions";

export const metadata: Metadata = { title: "ဖောက်သည် — Orange POS" };

export default function CustomerPage({ params, searchParams }: PageProps<"/app/customers/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Detail params={params} searchParams={searchParams} />
    </Suspense>
  );
}

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { timeZone: "Asia/Yangon", day: "2-digit", month: "short", year: "numeric" });
const dayTime = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Yangon", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const receiptNo = (n: number) => `ပြေစာ #${String(n).padStart(5, "0")}`;
const MEDALS: Icon3DName[] = ["medal-1", "medal-2", "medal-3"];

async function Detail({ params, searchParams }: { params: PageProps<"/app/customers/[id]">["params"]; searchParams: PageProps<"/app/customers/[id]">["searchParams"] }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const page = Math.max(1, Math.min(1000, Number(Array.isArray(sp.page) ? sp.page[0] : sp.page) || 1));
  const { shop, actor } = await requireShop({ perm: "customers" });
  const m = shopMoney(shop);
  const data = await getCustomer(shop.id, id, page);
  if (!data) notFound();
  const { customer: c, stats: s, orders, favs, openBills } = data;
  const avg = s.orders ? Math.round(s.spent / s.orders) : 0;

  return (
    <div className="space-y-4 sm:space-y-5">
      <Link href="/app/customers" className="inline-flex h-11 items-center gap-1.5 rounded-full pr-3 text-[14px] font-semibold text-ink-dim hover:text-brand-950">
        <Svg d="M15 6l-6 6 6 6" />
        ဖောက်သည်များ
      </Link>

      {/* profile */}
      <section className="rounded-3xl bg-white p-5 ring-1 ring-black/[.06] sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <Avatar name={c.name} size={64} />
            <div className="min-w-0">
              <h1 className="truncate text-[clamp(1.25rem,2.4vw,1.6rem)] leading-normal">{c.name}</h1>
              <p className="text-[13px] leading-[1.5] text-ink-dim">
                {day(c.createdAt)} ကတည်းက · နောက်ဆုံး {ago(s.daysAgo)}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <a
              href={`/app/print/statement/${c.id}`}
              target="_blank"
              rel="noopener"
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 text-[14px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5] sm:flex-none"
            >
              <Svg d="M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z" />
              စာရင်းရှင်းတမ်း
            </a>
            {c.phone ? (
              <a href={`tel:${c.phone}`} className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-50 px-4 text-[14px] font-semibold text-emerald-800 hover:bg-emerald-100 sm:flex-none">
                <Svg d={PHONE_ICON} />
                ဖုန်းခေါ်မယ်
              </a>
            ) : null}
            <DetailActions c={{ id: c.id, name: c.name, phone: c.phone, address: c.address, note: c.note }} />
          </div>
        </div>
        <dl className="mt-5 grid gap-3 border-t border-black/[.06] pt-4 text-[14px] sm:grid-cols-3">
          <Info label="ဖုန်း" value={c.phone} mono />
          <Info label="လိပ်စာ" value={c.address} />
          <Info label="မှတ်ချက်" value={c.note} />
        </dl>
      </section>

      {/* stats */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Tile icon="money-bag" tint="bg-emerald-50" label="ဝယ်ငွေ စုစုပေါင်း" value={m.fmt(s.spent)} unit={m.unit} />
        <Tile icon="cart" tint="bg-brand-50" label="ဝယ်ခဲ့တာ" value={String(s.orders)} unit="ကြိမ်" sub={s.first ? `ပထမဆုံး ${day(s.first)}` : undefined} />
        <Tile icon="chart-up" tint="bg-sky-50" label="တစ်ခါဝယ် ပျမ်းမျှ" value={m.fmt(avg)} unit={m.unit} sub={s.profit > 0 && has(actor, "viewCost") ? `အမြတ် ${m.fmt(s.profit)}` : undefined} />
        <Tile icon="hourglass" tint="bg-amber-50" label="ရရန် အကြွေး" value={m.fmt(s.due)} unit={m.unit} warn={s.due > 0} />
      </div>

      {openBills.length ? <OpenBills customerId={c.id} due={s.due} bills={openBills} m={m} /> : null}

      <div className="grid gap-4 lg:grid-cols-[1fr_340px] lg:items-start">
        {/* orders */}
        <section className="rounded-3xl bg-white ring-1 ring-black/[.06]">
          <h2 className="flex items-center gap-2.5 px-5 pb-2 pt-5 text-[16px] font-bold">
            <Icon3D name="memo" size={28} />
            အော်ဒါ မှတ်တမ်း

          </h2>
          {orders.length === 0 ? (
            <p className="px-5 pb-8 pt-4 text-center text-[14px] text-ink-dim">မဝယ်ရသေးပါ။</p>
          ) : (
            <ul className="divide-y divide-black/[.05] pb-2">
              {orders.map((o) => (
                <li key={o.id}>
                  <Link href={`/app/orders/${o.id}`} className="flex min-h-[60px] items-center gap-3 px-5 py-2.5 hover:bg-[#fcf8fa]">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14.5px] font-semibold leading-[1.5]">{o.names || `${o.items} ခု`}</p>
                      <p className="num truncate text-[12px] leading-[1.5] text-ink-dim">
                        {o.receiptNo ? `${receiptNo(o.receiptNo)} · ` : ""}
                        {dayTime(o.at)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="num text-[14.5px] font-bold leading-[1.5]">{m.fmt(o.total)}</p>
                      <Status due={o.due} m={m} />
                    </div>
                    <Svg d="M9 6l6 6-6 6" className="h-4 w-4 shrink-0 text-ink-dim/60" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {s.orders > CUSTOMER_ORDERS_PAGE ? (
            <div className="border-t border-black/[.05] px-5 py-4">
              <Pagination
                page={page}
                pages={Math.ceil(s.orders / CUSTOMER_ORDERS_PAGE)}
                total={s.orders}
                size={CUSTOMER_ORDERS_PAGE}
                href={(n) => `/app/customers/${c.id}${n > 1 ? `?page=${n}` : ""}`}
                noun="ခု"
              />
            </div>
          ) : null}
        </section>

        {/* favourites */}
        <section className="rounded-3xl bg-white p-5 ring-1 ring-black/[.06]">
          <h2 className="flex items-center gap-2.5 text-[16px] font-bold">
            <Icon3D name="trophy" size={28} />
            အကြိုက်ဆုံး ပစ္စည်း
          </h2>
          {favs.length === 0 ? (
            <p className="py-6 text-center text-[14px] text-ink-dim">မရှိသေးပါ။</p>
          ) : (
            <ol className="mt-3 space-y-1.5">
              {favs.map((f, i) => (
                <li key={f.name} className={`flex items-center gap-3 rounded-2xl p-2 ${i === 0 ? "bg-brand-50/60" : ""}`}>
                  <span className="grid w-7 shrink-0 place-items-center">
                    {i < 3 ? <Icon3D name={MEDALS[i]} size={24} /> : <span className="num grid h-6 w-6 place-items-center rounded-full bg-[#f4f1f2] text-[12px] font-bold text-ink-dim">{i + 1}</span>}
                  </span>
                  <ItemThumb src={f.imageUrl} name={f.name} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold leading-[1.5]">{f.name}</p>
                    <p className="num text-[12px] leading-[1.5] text-ink-dim">{f.qty} ခု</p>
                  </div>
                  <p className="num shrink-0 text-[13.5px] font-bold">{m.fmt(f.amount)}</p>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}

function Info({ label, value, mono }: { label: string; value: string | null; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12px] font-semibold text-ink-dim">{label}</dt>
      <dd className={`mt-0.5 whitespace-pre-line break-words leading-[1.6] ${mono ? "num" : ""} ${value ? "" : "text-ink-dim/60"}`}>{value || "—"}</dd>
    </div>
  );
}

function Tile({ icon, tint, label, value, unit, sub, warn }: { icon: Icon3DName; tint: string; label: string; value: string; unit: string; sub?: string; warn?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-3xl bg-white p-4 ring-1 ring-black/[.06]">
      <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${tint}`}>
        <Icon3D name={icon} size={32} />
      </span>
      <div className="min-w-0">
        <p className="truncate text-[12.5px] leading-[1.5] text-ink-dim">{label}</p>
        <p className={`num truncate text-[19px] font-bold leading-tight sm:text-[21px] ${warn ? "text-amber-800" : ""}`}>
          {value} <span className="text-[12px] font-semibold text-ink-dim">{unit}</span>
        </p>
        {sub ? <p className="num truncate text-[12px] text-ink-dim">{sub}</p> : null}
      </div>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="space-y-4 sm:space-y-5">
      <Skeleton className="h-11 w-36 rounded-full" />
      <Skeleton className="h-[190px] w-full rounded-3xl" />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[84px] rounded-3xl" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <Skeleton className="h-[420px] rounded-3xl" />
        <Skeleton className="h-[300px] rounded-3xl" />
      </div>
    </div>
  );
}

type Bill = { id: string; receiptNo: number | null; at: string; total: number; due: number; items: string; days: number };

/** Which bills this customer still owes on, each with its own "pay" button. */
function OpenBills({ customerId, due, bills, m }: { customerId: string; due: number; bills: Bill[]; m: Money }) {
  return (
    <section id="owed" aria-labelledby="owed-title" className="scroll-mt-24 rounded-3xl bg-white ring-1 ring-amber-200">
      <div className="flex flex-col gap-3 rounded-t-3xl bg-amber-50 px-5 py-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/70">
            <Icon3D name="hourglass" size={28} />
          </span>
          <div className="min-w-0">
            <h2 id="owed-title" className="text-[16px] font-bold leading-[1.5]">
              အကြွေး ယူထားတဲ့ ပြေစာ <span className="num text-[13px] font-semibold text-amber-900">{bills.length} စောင်</span>
            </h2>
            <p className="num text-[13.5px] leading-[1.5] text-amber-900">
              စုစုပေါင်း ကျန် <span className="font-bold">{m.fmt(due)}</span> {m.unit}
            </p>
          </div>
        </div>
        <Link href={`/app/credit?pay=${customerId}`} className="btn-primary inline-flex h-11 w-full items-center justify-center whitespace-nowrap rounded-xl px-5 text-[14.5px] font-semibold sm:w-auto">
          {bills.length > 1 ? "အကုန် / တချို့ ဆပ်မယ်" : "ငွေဆပ် မှတ်မယ်"}
        </Link>
      </div>
      <ul className="divide-y divide-black/[.05]">
        {bills.map((b) => (
          <li key={b.id} className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center sm:gap-4">
            <Link href={`/app/orders/${b.id}`} className="group flex min-w-0 flex-1 items-center gap-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14.5px] font-semibold leading-[1.5] group-hover:text-brand-700 group-hover:underline">{b.items || "ပစ္စည်း မရှိ"}</p>
                <p className="flex flex-wrap items-center gap-x-1.5 text-[12.5px] leading-[1.5] text-ink-dim">
                  {b.receiptNo ? <span className="num whitespace-nowrap">{receiptNo(b.receiptNo)} ·</span> : null}
                  <span className="num whitespace-nowrap">{dayTime(b.at)}</span>
                  <span className={`whitespace-nowrap ${b.days >= 30 ? "font-semibold text-red-600" : ""}`}>· {b.days <= 0 ? "ဒီနေ့" : `${b.days} ရက် ရှိပြီ`}</span>
                </p>
              </div>
              <Svg d="M9 6l6 6-6 6" className="hidden h-4 w-4 shrink-0 text-ink-dim/60 sm:block" />
            </Link>
            <div className="flex items-center gap-3">
              <div className="flex-1 text-left sm:text-right">
                <p className="num text-[15.5px] font-bold leading-[1.5] text-amber-800">
                  {m.fmt(b.due)} <span className="text-[11.5px] font-medium text-ink-dim">ကျန်</span>
                </p>
                {b.due < b.total ? <p className="num text-[12px] leading-[1.5] text-ink-dim">{m.fmt(b.total)} ထဲက</p> : null}
              </div>
              <Link
                href={`/app/credit?pay=${customerId}&bill=${b.id}`}
                aria-label={`${b.items || "ဒီပြေစာ"} (${dayTime(b.at)}) ကို ဆပ်မယ်`}
                className="inline-flex h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-xl bg-brand-50 px-4 text-[14px] font-semibold text-brand-800 ring-1 ring-brand-200 hover:bg-brand-100"
              >
                ဆပ်မယ်
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
