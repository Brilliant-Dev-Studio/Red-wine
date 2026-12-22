"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useMoney } from "@/app/_components/money";
import { MethodMark, methodLabel } from "@/app/_components/payment-method";
import { Card } from "@/app/_components/ui/card";
import { Icon3D } from "@/app/_components/ui/icon-3d";
import { Pagination } from "@/app/_components/ui/pagination";
import { usePaged } from "@/app/_components/ui/use-paged";
import { addDays, fmtYmd, todayYmd } from "@/lib/date-range";
import type { PaymentMethod } from "@/lib/db/schema";
import type { WebReports as Reports } from "@/lib/web-reports";
type DayRow = Reports["days"][number];
import { MoneyTrend, PaymentDonut } from "../dashboard-charts";
import { CategoryBars } from "./reports-charts";
import { CHART_INK, SERIES_SINGLE } from "@/lib/chart-colors";

/* Reports: four tabs over one date range. Every table can be downloaded as a
   CSV (opens in Excel / Google Sheets, Myanmar text kept via the UTF-8 BOM). */

const TABS = [
  ["summary", "အကျဉ်းချုပ်", "bar-chart"],
  ["items", "ပစ္စည်းအလိုက်", "package"],
  ["money", "ငွေဝင်", "credit-card"],
  ["staff", "ငွေကိုင်အလိုက်", "receipt"],
  ["customers", "ဖောက်သည်အလိုက်", "people"],
] as const;
type Tab = (typeof TABS)[number][0];

export function ReportsView({ data, period, fileTag, showCost = true, operations }: { operations: React.ReactNode; data: Reports; period: string; fileTag: string; showCost?: boolean }) {
  const [tab, setTab] = useState<Tab>("summary");
  return (
    <div id="reports-top" className="scroll-mt-24 space-y-4 sm:space-y-5">
      <div role="tablist" aria-label="အစီရင်ခံစာ အမျိုးအစား" className="grid grid-cols-2 gap-1 rounded-2xl bg-white p-1 ring-1 ring-black/[.07] sm:grid-cols-3 lg:inline-grid lg:grid-cols-5">
        {TABS.map(([id, label, icon]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 text-[14px] font-semibold transition-colors ${tab === id ? "bg-[#141012] text-white" : "text-ink-dim hover:text-pink-950"}`}
          >
            <Icon3D name={icon} size={22} className={tab === id ? "" : "opacity-60"} />
            {label}
          </button>
        ))}
      </div>

      {tab === "summary" ? <Summary operations={operations} data={data} period={period} fileTag={fileTag} showCost={showCost} /> : null}
      {tab === "money" && <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{operations}</div>}
      {tab !== "summary" && tab !== "money" && (
        <p className="rounded-2xl bg-white p-4 text-sm leading-loose text-ink-dim">မူရင်းအရောင်းဘောင်ချာအလိုက် ပြထားပါတယ်။ {showCost && "ပြန်အပ်၊ လဲလှယ်မှုနဲ့ ဆိုင်အသုံးစရိတ် နုတ်ပြီး ဆိုင်ရဲ့အသားတင်အမြတ်ကို အကျဉ်းချုပ်မှာ ကြည့်နိုင်ပါတယ်။"}</p>
      )}
      {tab === "items" ? <Items data={data} period={period} fileTag={fileTag} showCost={showCost} /> : null}
      {tab === "money" ? <Money data={data} period={period} fileTag={fileTag} showCost={showCost} /> : null}
      {tab === "staff" ? <Staff data={data} period={period} fileTag={fileTag} showCost={showCost} /> : null}
      {tab === "customers" ? <Customers data={data} period={period} fileTag={fileTag} showCost={showCost} /> : null}
    </div>
  );
}

type P = { data: Reports; period: string; fileTag: string; showCost: boolean };
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const count = (n: number) => new Intl.NumberFormat("en-US").format(n);
/** Drop the columns at `idx` (cost / profit) when costs are hidden. */
const without = <T,>(on: boolean, list: T[], idx: number[]) => (on ? list : list.filter((_, i) => !idx.includes(i)));

/* ---------- summary ---------- */

function Summary({ data, period, fileTag, showCost, operations }: P & { operations: React.ReactNode }) {
  const m = useMoney();
  /** CSV money columns in whole currency units. */
  const w = (minor: number) => minor / m.scale;
  const s = data.summary;
  const days = useMemo(() => [...data.days].reverse(), [data.days]);
  const paged = usePaged(days, 31, period);
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      <Card title="အရောင်း လမ်းကြောင်း" icon="chart-up" hint={period} className="md:col-span-2">
        <MoneyTrend buckets={data.trend} granularity={data.granularity} showProfit={showCost} />
      </Card>

      <Card title={showCost ? "အရှုံးအမြတ် ရှင်းတမ်း" : "ရောင်းရငွေ ရှင်းတမ်း"} icon="memo" hint={period}>
        <dl className="text-[14px]">
          <Line k="ပစ္စည်း တန်ဖိုး" v={s.gross} />
          {s.discount ? <Line k="လျှော့စျေး" v={-s.discount} /> : null}
          {s.extras ? <Line k="အပို ကြေး (ပို့ခ စသည်)" v={s.extras} /> : null}
          <Line k="ပြန်အမ်းငွေ" v={-s.refunds} />
          <Line k="လဲလှယ်ရငွေ" v={s.extra} />
          <Line k="အသားတင်ရောင်းရငွေ" v={s.revenue} strong />
          {showCost && <>
            <Line k="ပြန်လဲပြီး ဝယ်ရင်း" v={s.grossProfit - s.revenue} />
            <Line k="အကြမ်းအမြတ်" v={s.grossProfit} strong />
            <Line k="ဆိုင်အသုံးစရိတ်" v={-s.expenses} />
            <Line k="အသားတင်အမြတ်" v={s.profit} strong total note={s.margin === null ? undefined : `Net Margin ${s.margin}%`} />
          </>}
          <div className="mt-4 space-y-0 rounded-2xl bg-[#faf8f9] px-3 py-1">
            <Line k="ငွေ ရပြီး" v={s.revenue - s.due} small />
            <Line k="အကြွေး ပေးထား" v={s.due} small />
            {s.tip ? <Line k="Tip (ဝန်ထမ်းအတွက်)" v={s.tip} small /> : null}
          </div>
        </dl>
      </Card>

      {operations}
      <Card
        title="နေ့စဉ် အသားတင်စာရင်း"
        icon="clipboard"
        hint={period}
        className="md:col-span-2 xl:col-span-3"
        action={
          <CsvButton
            name={`daily-${fileTag}`}
            head={without(showCost, ["ရက်", "အော်ဒါ", "အသားတင်ရောင်းရငွေ", "လျှော့စျေး", "ဘေလ်အပိုကြေး", "ပြန်လဲပြီး ဝယ်ရင်း", "အသားတင်အမြတ်", "အကြွေး", "ပြန်အမ်းငွေ", "လဲလှယ်ရငွေ", "ဆိုင်အသုံးစရိတ်", "အကြမ်းအမြတ်"], [5, 6, 10, 11])}
            rows={days.map((d) => without(showCost, [d.day, d.orders, w(d.revenue), w(d.discount), w(d.extras), w(d.revenue - d.grossProfit), w(d.profit), w(d.due), w(d.refunds), w(d.extra), w(d.expenses), w(d.grossProfit)], [5, 6, 10, 11]))}
          />
        }
      >
        <DailyTable days={paged.items} all={days} total={s} showCost={showCost} />
        <div className="mt-3">
          <Pagination page={paged.page} pages={paged.pages} total={days.length} size={31} onChange={paged.setPage} anchorId="reports-top" noun="ရက်" />
        </div>
      </Card>
    </div>
  );
}

function Line({ k, v, strong, total, small, note }: { k: string; v: number; strong?: boolean; total?: boolean; small?: boolean; note?: string }) {
  const m = useMoney();
  return (
    <div className={`flex flex-wrap items-baseline justify-between gap-3 ${small ? "py-2 text-[13px]" : "py-2.5"} ${strong ? "border-t border-black/[.08]" : ""} ${total ? "border-b-[3px] border-double" : ""}`}>
      <dt className={`leading-[1.6] ${strong ? "font-semibold" : "text-ink-dim"}`}>
        {k}
        {note ? <span className="num ml-2 whitespace-nowrap rounded-full bg-emerald-50 px-2 py-0.5 text-[11.5px] font-semibold text-emerald-700">{note}</span> : null}
      </dt>
      <dd className={`num shrink-0 ${strong ? "text-[17px] font-bold" : "font-semibold"} ${v < 0 ? "text-red-700" : ""}`}>
        {v < 0 ? "−" : ""}
        {m.fmt(Math.abs(v))}
      </dd>
    </div>
  );
}

/* ---------- items ---------- */

const SORTS = [
  ["revenue", "ရောင်းရငွေ"],
  ["qty", "အရေအတွက်"],
  ["profit", "အမြတ်"],
] as const;
type Sort = (typeof SORTS)[number][0];

function Items({ data, period, fileTag, showCost }: P) {
  const m = useMoney();
  const w = (minor: number) => minor / m.scale;
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("revenue");
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return data.items.filter((i) => !needle || i.name.toLowerCase().includes(needle) || i.category.toLowerCase().includes(needle)).sort((a, b) => b[sort] - a[sort]);
  }, [data.items, q, sort]);
  const paged = usePaged(shown, 25, `${q}|${sort}|${period}`);
  const total = data.items.reduce((t, i) => t + i.revenue, 0);

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <Card title="အမျိုးအစားအလိုက်" icon="pie" hint={period} className="self-start">
        <CategoryBars data={data.categories} />
      </Card>

      <Card
        title="ပစ္စည်း / ဝန်ဆောင်မှု အလိုက်"
        icon="package"
        action={
          <CsvButton
            name={`items-${fileTag}`}
            head={without(showCost, ["ပစ္စည်း", "အမျိုးအစား", "အရေအတွက်", "ရောင်းရငွေ", "ဝယ်ရင်း", "အမြတ်", "Margin %"], [4, 5, 6])}
            rows={shown.map((i) => without(showCost, [i.name, i.category, i.qty, w(i.revenue), w(i.cost), w(i.profit), pct(i.profit, i.revenue)], [4, 5, 6]))}
          />
        }
      >
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">ပစ္စည်း ရှာမယ်</span>
            <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-dim" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="ပစ္စည်း / အမျိုးအစား ရှာမယ်"
              className="h-11 w-full rounded-xl bg-[#f6f4f5] pl-10 pr-3 text-[16px] outline-none ring-1 ring-transparent placeholder:text-ink-dim/60 focus:bg-white focus:ring-2 focus:ring-pink-400 sm:text-[14px]"
            />
          </label>
          <div role="radiogroup" aria-label="စီမယ်" className="flex rounded-xl bg-[#f6f4f5] p-1">
            {SORTS.filter(([id]) => showCost || id !== "profit").map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={sort === id}
                onClick={() => setSort(id)}
                className={`h-9 flex-1 whitespace-nowrap rounded-lg px-3 text-[13px] font-semibold sm:flex-none ${sort === id ? "bg-white text-pink-950 shadow-sm ring-1 ring-black/[.06]" : "text-ink-dim hover:text-pink-950"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {shown.length ? (
          <>
            <ul className="divide-y divide-black/[.06]">
              {paged.items.map((it, i) => {
                const rank = paged.offset + i + 1;
                const share = pct(it.revenue, total);
                return (
                  <li key={it.key} className={`flex items-center gap-3 rounded-xl py-2.5 ${rank === 1 && !q ? "-mx-2 bg-amber-50/60 px-2" : ""}`}>
                    {rank <= 3 && !q ? (
                      <Icon3D name={(["medal-1", "medal-2", "medal-3"] as const)[rank - 1]} size={28} />
                    ) : (
                      <span className="num grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#f4f1f2] text-[12px] font-bold text-ink-dim">{rank}</span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-[14px] font-semibold leading-[1.6]">{it.name}</span>
                        <span className="num shrink-0 text-[14px] font-bold">{sort === "qty" ? count(it.qty) : m.fmt(it[sort])}</span>
                      </span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-ink-dim">
                        <span className="truncate">{it.category}</span>
                        <span className="num whitespace-nowrap">{count(it.qty)} ခု</span>
                        {sort !== "revenue" ? <span className="num whitespace-nowrap">ရောင်း {m.fmt(it.revenue)}</span> : null}
                        {!showCost ? null : sort !== "profit" ? (
                          <span className={`num whitespace-nowrap ${it.profit < 0 ? "font-semibold text-red-700" : ""}`}>
                            အမြတ် {m.fmt(it.profit)} ({pct(it.profit, it.revenue)}%)
                          </span>
                        ) : (
                          <span className="num whitespace-nowrap">Margin {pct(it.profit, it.revenue)}%</span>
                        )}
                        <span className="num whitespace-nowrap">{share}%</span>
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
            <div className="mt-3">
              <Pagination page={paged.page} pages={paged.pages} total={shown.length} size={25} onChange={paged.setPage} anchorId="reports-top" noun="ခု" />
            </div>
            <p className="mt-2 text-[12px] leading-[1.6] text-ink-dim">ပစ္စည်းတန်ဖိုးက လျှော့စျေး မနုတ်ရသေးတဲ့ ဈေးနဲ့ပါ။</p>
          </>
        ) : (
          <Empty text={q ? "ရှာတာ မတွေ့ပါ" : "ဒီကာလ အရောင်း မရှိသေးပါ"} />
        )}
      </Card>
    </div>
  );
}

/* ---------- money in ---------- */

function Money({ data, period, fileTag }: P) {
  const m = useMoney();
  const w = (minor: number) => minor / m.scale;
  const total = data.payments.reduce((t, p) => t + p.amount, 0);
  const repay = data.payments.reduce((t, p) => t + p.repay, 0);
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      <Card title="ငွေပေးချေမှု အလိုက်" icon="credit-card" hint={m.amt(total)}>
        <PaymentDonut data={data.payments} />
      </Card>
      <Card
        title="ငွေဝင် စာရင်း"
        icon="money-bag"
        hint={period}
        className="xl:col-span-2"
        action={
          <CsvButton
            name={`payments-${fileTag}`}
            head={["နည်းလမ်း", "ဆိုင်မှာ ရ", "အကြွေး ပြန်ရ", "စုစုပေါင်း", "အကြိမ်"]}
            rows={data.payments.map((p) => [methodLabel(p.method), w(p.sale), w(p.repay), w(p.amount), p.n])}
          />
        }
      >
        <ul className="divide-y divide-black/[.06]">
          {data.payments.map((p) => (
            <li key={p.method} className={`flex items-center gap-3 py-3 ${p.amount ? "" : "opacity-55"}`}>
              <MethodMark id={p.method as PaymentMethod} size={40} />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[14.5px] font-semibold">{methodLabel(p.method)}</span>
                  <span className="num shrink-0 text-[15px] font-bold">{m.fmt(p.amount)}</span>
                </span>
                <span className="mt-0.5 flex flex-wrap gap-x-3 text-[12px] text-ink-dim">
                  <span className="num whitespace-nowrap">{p.n} ကြိမ်</span>
                  <span className="num whitespace-nowrap">ဆိုင်မှာ {m.fmt(p.sale)}</span>
                  {p.repay ? <span className="num whitespace-nowrap text-violet-700">အကြွေးပြန် {m.fmt(p.repay)}</span> : null}
                  <span className="num whitespace-nowrap">{pct(p.amount, total)}%</span>
                </span>
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#faf8f9] px-4 py-3 text-[14px]">
          <span className="font-semibold">စုစုပေါင်း ငွေဝင်</span>
          <span className="num text-[17px] font-bold">{m.amt(total)}</span>
          {repay ? (
            <span className="w-full text-[12.5px] text-ink-dim">
              အကြွေး ပြန်ဆပ်ငွေ <span className="num font-semibold text-pink-950">{m.fmt(repay)}</span> {m.unit} ပါဝင်ပါတယ်
            </span>
          ) : null}
        </div>
      </Card>
    </div>
  );
}

/* ---------- cashiers ---------- */

const MEDALS = ["medal-1", "medal-2", "medal-3"] as const;

function Staff({ data, period, fileTag, showCost }: P) {
  const m = useMoney();
  const w = (minor: number) => minor / m.scale;
  const rows = data.staff;
  const total = rows.reduce((t, r) => t + r.revenue, 0);
  const top = Math.max(1, ...rows.map((r) => r.revenue));
  const methods = ["cash", "kbzpay", "wavepay", "ayapay", "bank"] as const;
  if (!rows.length)
    return (
      <Card title="ငွေကိုင်အလိုက် အရောင်း" icon="receipt" hint={period}>
        <Empty text="ဒီကာလ အရောင်း မရှိသေးပါ" />
      </Card>
    );
  return (
    <div className="space-y-4">
      <Card
        title="ငွေကိုင်အလိုက် အရောင်း"
        icon="receipt"
        hint={`${period} · ${rows.length} ယောက်`}
        action={
          <CsvButton
            name={`cashiers-${fileTag}`}
            head={without(showCost, ["ငွေကိုင်", "အော်ဒါ", "ရောင်းရငွေ", "အမြတ်", "လျှော့စျေး", "အကြွေး ပေး", ...methods.map((x) => methodLabel(x))], [3])}
            rows={rows.map((r) => without(showCost, [r.name, r.orders, w(r.revenue), w(r.profit), w(r.discount), w(r.due), ...methods.map((x) => w(r.methods.find((y) => y.method === x)?.amount ?? 0))], [3]))}
          />
        }
      >
        <ul aria-label={`ငွေကိုင်အလိုက် ရောင်းရငွေ: ${rows.map((r) => `${r.name} ${m.amt(r.revenue)}`).join("၊ ")}`} className="space-y-2">
          {rows.map((r, i) => (
            <li key={r.id ?? "owner"} className={`rounded-2xl px-3 py-2.5 ${i === 0 ? "bg-amber-50/50" : ""}`}>
              <div className="flex items-center gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center">
                  {i < 3 ? <Icon3D name={MEDALS[i]} size={26} /> : <span className="num grid h-7 w-7 place-items-center rounded-full bg-[#f1eef0] text-[12.5px] font-bold text-ink-dim">{i + 1}</span>}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span className="truncate text-[14.5px] font-semibold leading-normal" style={{ color: CHART_INK.primary }}>
                      {r.name}
                    </span>
                    <span className="num text-[14.5px] font-bold" style={{ color: CHART_INK.primary }}>
                      {m.fmt(r.revenue)} <span className="text-[12px] font-semibold" style={{ color: CHART_INK.secondary }}>{m.unit}</span>
                    </span>
                  </span>
                  <span className="mt-1 block h-2.5 rounded-full" style={{ background: CHART_INK.grid }}>
                    <span className="block h-2.5 rounded-full" style={{ width: `${(r.revenue / top) * 100}%`, minWidth: r.revenue ? 6 : 0, background: SERIES_SINGLE }} />
                  </span>
                  <span className="num mt-1 block text-[12px] leading-normal" style={{ color: CHART_INK.secondary }}>
                    {count(r.orders)} အော်ဒါ · {pct(r.revenue, total)}%{showCost ? ` · အမြတ် ${m.fmt(r.profit)}` : ""}
                  </span>
                </span>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {rows.map((r) => {
          const taken = r.methods.filter((x) => x.amount);
          return (
            <section key={r.id ?? "owner"} aria-label={r.name} className="rounded-3xl bg-white p-5 ring-1 ring-black/[.06]">
              <div className="flex items-center justify-between gap-2">
                <h3 className="min-w-0 truncate text-[16px] font-semibold leading-normal">{r.name}</h3>
                <span className="num shrink-0 text-[12.5px] text-ink-dim">{count(r.orders)} အော်ဒါ</span>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2">
                <Stat k="ရောင်းရငွေ" v={m.fmt(r.revenue)} />
                {showCost ? <Stat k="အမြတ်" v={m.fmt(r.profit)} /> : <Stat k="ပျမ်းမျှ" v={m.fmt(r.orders ? Math.round(r.revenue / r.orders) : 0)} />}
                <Stat k="အကြွေး ပေး" v={m.fmt(r.due)} tone={r.due ? "text-violet-700" : undefined} />
                <Stat k="လျှော့စျေး" v={m.fmt(r.discount)} />
              </dl>
              <p className="mt-4 text-[12.5px] font-semibold text-ink-dim">ငွေ လက်ခံပုံ</p>
              {taken.length ? (
                <ul className="mt-1.5 space-y-1.5">
                  {taken.map((x) => (
                    <li key={x.method} className="flex items-center gap-2.5 text-[13.5px]">
                      <MethodMark id={x.method} size={24} />
                      <span className="min-w-0 flex-1 truncate">{methodLabel(x.method)}</span>
                      <span className="num font-semibold">{m.fmt(x.amount)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-[13px] text-ink-dim">ငွေ မရသေး (အကြွေးချည်း)</p>
              )}
              {r.top.length ? (
                <>
                  <p className="mt-4 text-[12.5px] font-semibold text-ink-dim">အများဆုံး ရောင်းတာ</p>
                  <ol className="mt-1.5 space-y-1">
                    {r.top.map((t, i) => (
                      <li key={t.name} className="flex items-baseline gap-2 text-[13.5px] leading-normal">
                        <span className="num w-4 shrink-0 text-right text-[12px] text-ink-dim">{i + 1}</span>
                        <span className="min-w-0 flex-1 truncate">{t.name}</span>
                        <span className="num shrink-0 text-[12.5px] text-ink-dim">×{count(t.qty)}</span>
                        <span className="num w-[5.5rem] shrink-0 text-right font-semibold">{m.fmt(t.revenue)}</span>
                      </li>
                    ))}
                  </ol>
                </>
              ) : null}
            </section>
          );
        })}
      </div>
      <p className="text-[12.5px] leading-normal text-ink-dim">အော်ဒါ ထည့်တဲ့သူ (ငွေကိုင်) အလိုက်ပါ။ “ပိုင်ရှင်” က ပိုင်ရှင် အကောင့်နဲ့ ကိုယ်တိုင် ရောင်းတာ။ ငွေ လက်ခံပုံမှာ အကြွေး ပြန်ဆပ်ငွေ မပါပါ။</p>
    </div>
  );
}

function Stat({ k, v, tone }: { k: string; v: string; tone?: string }) {
  return (
    <div className="rounded-2xl bg-[#faf8f9] px-3 py-2">
      <dt className="text-[12px] leading-normal text-ink-dim">{k}</dt>
      <dd className={`num text-[15px] font-bold leading-normal ${tone ?? ""}`}>{v}</dd>
    </div>
  );
}

/* ---------- customers ---------- */

function Customers({ data, period, fileTag, showCost }: P) {
  const m = useMoney();
  const w = (minor: number) => minor / m.scale;
  const paged = usePaged(data.customers, 25, period);
  const named = data.customers.reduce((t, c) => t + c.amount, 0);
  const all = named + data.walkIn.amount;
  return (
    <Card
      title="ဖောက်သည်အလိုက် အရောင်း"
      icon="people"
      hint={period}
      action={
        <CsvButton
          name={`customers-${fileTag}`}
          head={without(showCost, ["ဖောက်သည်", "ဖုန်း", "အော်ဒါ", "ဝယ်ငွေ", "အမြတ်", "အကြွေး"], [4])}
          rows={[...data.customers.map((c) => [c.name, c.phone ?? "", c.orders, w(c.amount), w(c.profit), w(c.due)]), ["လမ်းသွား ဖောက်သည်", "", data.walkIn.orders, w(data.walkIn.amount), "", ""]].map((r) => without(showCost, r, [4]))}
        />
      }
    >
      <div className="mb-3 grid gap-2 sm:grid-cols-2">
        <div className="rounded-2xl bg-pink-50/60 px-4 py-3">
          <p className="text-[12.5px] text-ink-dim">နာမည်ရှိ ဖောက်သည် ({data.customers.length} ယောက်)</p>
          <p className="num text-[17px] font-bold">
            {m.fmt(named)} <span className="text-[12px] font-semibold text-ink-dim">{m.unit} · {pct(named, all)}%</span>
          </p>
        </div>
        <div className="rounded-2xl bg-[#faf8f9] px-4 py-3">
          <p className="text-[12.5px] text-ink-dim">
            လမ်းသွား ဖောက်သည် (<span className="num">{data.walkIn.orders}</span> အော်ဒါ)
          </p>
          <p className="num text-[17px] font-bold">
            {m.fmt(data.walkIn.amount)} <span className="text-[12px] font-semibold text-ink-dim">{m.unit} · {pct(data.walkIn.amount, all)}%</span>
          </p>
        </div>
      </div>

      {data.customers.length ? (
        <>
          <ul className="divide-y divide-black/[.06]">
            {paged.items.map((c, i) => {
              const rank = paged.offset + i + 1;
              return (
                <li key={c.id}>
                  <Link href={`/app/customers/${c.id}`} className={`flex min-h-[56px] items-center gap-3 rounded-xl py-2.5 hover:bg-[#faf8f9] ${rank === 1 ? "-mx-2 bg-amber-50/60 px-2" : ""}`}>
                    {rank <= 3 ? (
                      <Icon3D name={(["medal-1", "medal-2", "medal-3"] as const)[rank - 1]} size={28} />
                    ) : (
                      <span className="num grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#f4f1f2] text-[12px] font-bold text-ink-dim">{rank}</span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-[14px] font-semibold leading-[1.6]">{c.name}</span>
                        <span className="num shrink-0 text-[14px] font-bold">{m.fmt(c.amount)}</span>
                      </span>
                      <span className="mt-0.5 flex flex-wrap gap-x-3 text-[12px] text-ink-dim">
                        <span className="num whitespace-nowrap">{c.orders} အော်ဒါ</span>
                        {showCost ? <span className="num whitespace-nowrap">အမြတ် {m.fmt(c.profit)}</span> : null}
                        {c.due ? <span className="num whitespace-nowrap font-semibold text-violet-700">အကြွေး {m.fmt(c.due)}</span> : null}
                        <span className="num whitespace-nowrap">နောက်ဆုံး {fmtYmd(new Date(new Date(c.last).getTime() + 6.5 * 3_600_000).toISOString().slice(0, 10))}</span>
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="mt-3">
            <Pagination page={paged.page} pages={paged.pages} total={data.customers.length} size={25} onChange={paged.setPage} anchorId="reports-top" noun="ယောက်" />
          </div>
          <p className="mt-2 text-[12px] leading-[1.6] text-ink-dim">“အကြွေး” က ဒီကာလ ဝယ်တုန်းက ကျန်ခဲ့တာ (နောက်မှ ဆပ်ပြီးတာ မနုတ်ရသေး)။</p>
        </>
      ) : (
        <Empty text="ဒီကာလ နာမည်ရှိ ဖောက်သည် ဝယ်တာ မရှိသေးပါ" />
      )}
    </Card>
  );
}

/* ---------- daily list ---------- */

const WEEKDAY = ["တနင်္ဂနွေ", "တနင်္လာ", "အင်္ဂါ", "ဗုဒ္ဓဟူး", "ကြာသပတေး", "သောကြာ", "စနေ"];
const weekday = (ymd: string) => WEEKDAY[new Date(`${ymd}T00:00:00Z`).getUTCDay()];
const dayHref = (ymd: string) => `/app/orders?from=${ymd}&to=${ymd}`;

/**
 * One card-row per day, read left to right like a sentence:
 * the day → how much came in (bar) → what was left as profit → what is still owed.
 * Small extras (discount, extra charges, cost) sit underneath only when they are not zero.
 * Days with no sales fold into a thin line. Each day opens that day's orders.
 */
function DailyTable({ days, all, total, showCost }: { days: DayRow[]; all: DayRow[]; total: Reports["summary"]; showCost: boolean }) {
  const m = useMoney();
  const today = todayYmd();
  const yesterday = addDays(today, -1);
  const max = Math.max(1, ...all.map((d) => d.revenue));
  const best = all.reduce<DayRow | null>((b, d) => (d.revenue > (b?.revenue ?? 0) ? d : b), null);
  const active = all.filter((d) => d.orders).length;
  const avg = active ? Math.round(total.revenue / active) : 0;
  const ks = <span className="ml-0.5 text-[.72em] font-semibold text-ink-dim">{m.unit}</span>;

  const Badge = ({ d }: { d: DayRow }) =>
    d.day === today ? (
      <span className="whitespace-nowrap rounded-full bg-pink-50 px-2 py-0.5 text-[11.5px] font-semibold text-pink-800">ဒီနေ့</span>
    ) : d.day === yesterday ? (
      <span className="whitespace-nowrap rounded-full bg-[#f4f1f2] px-2 py-0.5 text-[11.5px] font-semibold text-ink-dim">မနေ့က</span>
    ) : null;

  const Profit = ({ v, of }: { v: number; of: number }) =>
    v < 0 ? (
      <span className="text-red-700">
        <span className="block text-[11.5px] font-semibold leading-[1.5]">အရှုံး</span>
        <span className="num block text-[16px] font-bold leading-tight">
          −{m.fmt(-v)}
          {ks}
        </span>
      </span>
    ) : (
      <span className="text-emerald-800">
        <span className="block text-[11.5px] font-semibold leading-[1.5]">
          အမြတ် <span className="num font-normal text-ink-dim">{of > 0 ? `(${pct(v, of)}%)` : ""}</span>
        </span>
        <span className="num block text-[16px] font-bold leading-tight">
          {m.fmt(v)}
          {ks}
        </span>
      </span>
    );

  const facts: [string, React.ReactNode, string][] = [
    ["ရောင်းရတဲ့ နေ့", <><span className="num">{active}</span> ရက်</>, `${all.length} ရက်ထဲက`],
    ["တစ်ရက် ပျမ်းမျှ ရောင်းရငွေ", <><span className="num">{m.fmt(avg)}</span>{ks}</>, "ရောင်းရတဲ့ နေ့တွေနဲ့ တွက်"],
    ["အရောင်းအကောင်းဆုံး နေ့", best ? <span className="num">{fmtYmd(best.day, true)}</span> : "–", best ? `${m.amt(best.revenue)} · ${weekday(best.day)}` : ""],
  ];

  return (
    <div>
      {/* quick facts, in words */}
      <dl className="mb-3 grid gap-2 sm:grid-cols-3 sm:gap-3">
        {facts.map(([k, v, sub]) => (
          <div key={k} className="flex items-baseline justify-between gap-3 rounded-2xl bg-[#faf7f8] px-3.5 py-2.5 sm:block">
            <dt className="text-[12.5px] leading-[1.6] text-ink-dim">{k}</dt>
            <dd className="text-right sm:text-left">
              <span className="block text-[17px] font-bold leading-snug">{v}</span>
              {sub ? <span className="num block text-[12px] leading-[1.5] text-ink-dim">{sub}</span> : null}
            </dd>
          </div>
        ))}
      </dl>

      {/* how to read it */}
      <details className="group mb-3 rounded-2xl ring-1 ring-black/[.06] open:bg-[#fcfafb]">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3.5 text-[13px] font-semibold text-pink-700 [&::-webkit-details-marker]:hidden">
          <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 11v5M12 8h.01" />
          </svg>
          ဒီစာရင်း ဘယ်လို ဖတ်မလဲ?
          <svg viewBox="0 0 24 24" className="ml-auto h-4 w-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M6 9l6 6 6-6" />
          </svg>
        </summary>
        <ul className="grid gap-x-6 gap-y-1.5 px-3.5 pb-3 text-[12.5px] leading-[1.6] text-ink-dim sm:grid-cols-2">
          <li>အသားတင်ရောင်းရငွေမှာ ပြန်အမ်းငွေ နုတ်ပြီး လဲလှယ်ရငွေ ထည့်ထားပါတယ်။</li>
          {showCost && <li>အသားတင်အမြတ်မှာ ပြန်လဲပြီး ပစ္စည်းဝယ်ရင်းနဲ့ ဆိုင်အသုံးစရိတ်ကို နုတ်ထားပါတယ်။</li>}
          <li><b className="text-violet-700">အကြွေး</b> — အဲ့နေ့ ရောင်းခဲ့ပြီး မရသေးတဲ့ ငွေ။</li>
          <li><b className="text-ink">ရက်ကို နှိပ်ရင်</b> — အဲ့နေ့ အော်ဒါတွေ အကုန် ကြည့်လို့ရတယ်။</li>
        </ul>
      </details>

      <ul className="space-y-2">
        {days.map((d) => {
          const isBest = !!best && d.day === best.day && d.orders > 0;
          if (!d.orders && !d.refunds && !d.extra && !d.expenses && !d.profit)
            return (
              <li key={d.day} className="flex min-h-11 items-center gap-2 rounded-2xl px-3.5 py-2 text-[13px] text-ink-dim/80 border border-dashed border-black/10">
                <span className="num font-semibold">{fmtYmd(d.day, true)}</span>
                <span>{weekday(d.day)}</span>
                <Badge d={d} />
                <span className="ml-auto">အရောင်း မရှိ</span>
              </li>
            );
          const extra: [string, number, string][] = [
            ["လျှော့ဈေး", d.discount, "text-ink-dim"],
            ["ပြန်အမ်းငွေ", d.refunds, "text-ink-dim"],
            ["လဲလှယ်ရငွေ", d.extra, "text-ink-dim"],
            ["ဘေလ်အပိုကြေး", d.extras, "text-ink-dim"],
            ...(showCost ? ([["ပြန်လဲပြီး ဝယ်ရင်း", d.revenue - d.grossProfit, "text-ink-dim"], ["ဆိုင်အသုံးစရိတ်", d.expenses, "text-ink-dim"]] as [string, number, string][]) : []),
          ];
          return (
            <li key={d.day}>
              <Link
                href={dayHref(d.day)}
                title="ဒီနေ့ အော်ဒါတွေ ကြည့်မယ်"
                className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 rounded-2xl px-3.5 py-3 ring-1 transition-colors md:grid-cols-[10.5rem_minmax(0,1fr)_9rem_8rem] ${isBest ? "bg-amber-50/50 ring-amber-200 hover:bg-amber-50" : "ring-black/[.06] hover:bg-[#fcf8f9]"}`}
              >
                {/* day */}
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="num whitespace-nowrap text-[14.5px] font-semibold">{fmtYmd(d.day, true)}</span>
                    <Badge d={d} />
                    {isBest ? (
                      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-amber-100 px-2 py-0.5 text-[11.5px] font-semibold text-amber-900">
                        <svg viewBox="0 0 24 24" className="h-3 w-3" fill="currentColor" aria-hidden>
                          <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />
                        </svg>
                        အကောင်းဆုံး
                      </span>
                    ) : null}
                  </span>
                  <span className="block text-[12.5px] leading-[1.6] text-ink-dim">
                    {weekday(d.day)} · <span className="num">{d.orders}</span> အော်ဒါ
                  </span>
                </span>

                {/* sales + bar */}
                <span className="col-span-2 row-start-2 min-w-0 md:col-span-1 md:row-start-auto">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="text-[11.5px] font-semibold text-ink-dim">ရောင်းရငွေ</span>
                    <span className="num text-[16px] font-bold">
                      {m.fmt(d.revenue)}
                      {ks}
                    </span>
                  </span>
                  <span className="mt-1 block h-2 overflow-hidden rounded-full bg-[#f4f1f2]" aria-hidden>
                    <span className={`block h-full rounded-full ${isBest ? "bg-pink-600" : "bg-pink-400"}`} style={{ width: `${d.revenue > 0 ? Math.max(3, (d.revenue / max) * 100) : 0}%` }} />
                  </span>
                  {extra.some(([, v]) => v) ? (
                    <span className="mt-1.5 flex flex-wrap gap-1.5">
                      {extra
                        .filter(([, v]) => v)
                        .map(([k, v]) => (
                          <span key={k} className="whitespace-nowrap rounded-full bg-[#f6f4f5] px-2 py-0.5 text-[11.5px] text-ink-dim">
                            {k} <span className="num font-semibold text-ink">{m.fmt(v)}</span>
                          </span>
                        ))}
                    </span>
                  ) : null}
                </span>

                {/* profit */}
                {showCost ? (
                  <span className="col-start-2 row-start-1 text-right md:col-start-auto md:row-start-auto">
                    <Profit v={d.profit} of={d.revenue} />
                  </span>
                ) : null}

                {/* still owed */}
                <span className={`text-right max-md:col-span-2 max-md:flex max-md:items-baseline max-md:justify-between ${showCost ? "" : "max-md:row-start-1 max-md:col-start-2 max-md:col-span-1"}`}>
                  {d.due ? (
                    <>
                      <span className="block text-[11.5px] font-semibold text-violet-700">အကြွေး (မရသေး)</span>
                      <span className="num block text-[15px] font-bold text-violet-700">
                        {m.fmt(d.due)}
                        {ks}
                      </span>
                    </>
                  ) : (
                    <span className="hidden text-[12px] text-ink-dim/70 md:block">အကြွေး မရှိ</span>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      {/* period total */}
      <div className="mt-3 grid gap-2 rounded-2xl bg-[#141012] px-4 py-3 text-white sm:grid-cols-[auto_1fr_1fr_1fr] sm:items-center sm:gap-6">
        <p className="text-[14px] font-semibold">
          စုစုပေါင်း <span className="num font-normal text-white/60">· {total.orders} အော်ဒါ</span>
        </p>
        {(
          [
            ["ရောင်းရငွေ", total.revenue, "text-white"],
            ...(showCost ? [[total.profit < 0 ? "အရှုံး" : "အမြတ်", Math.abs(total.profit), total.profit < 0 ? "text-red-300" : "text-emerald-300"]] : []),
            ["အကြွေး", total.due, "text-violet-300"],
          ] as [string, number, string][]
        ).map(([k, v, c]) => (
          <p key={k} className="flex items-baseline justify-between gap-2 sm:block">
            <span className="block text-[12px] text-white/60">{k}</span>
            <span className={`num block text-[17px] font-bold ${c}`}>
              {m.fmt(v)} <span className="text-[12px] font-semibold text-white/60">{m.unit}</span>
            </span>
          </p>
        ))}
      </div>
    </div>
  );
}

/* ---------- shared bits ---------- */

function CsvButton({ name, head, rows }: { name: string; head: string[]; rows: (string | number)[][] }) {
  const download = () => {
    const esc = (v: string | number) => {
      const s = String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = "﻿" + [head, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `${name}.csv` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <button
      type="button"
      onClick={download}
      disabled={!rows.length}
      className="-my-1 inline-flex h-11 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-[13px] font-semibold text-pink-700 ring-1 ring-black/[.08] hover:bg-pink-50 disabled:opacity-40"
    >
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
      </svg>
      CSV
    </button>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="grid place-items-center gap-2 py-10 text-center">
      <Icon3D name="bar-chart" size={56} />
      <p className="text-[14px] text-ink-dim">{text}</p>
    </div>
  );
}
