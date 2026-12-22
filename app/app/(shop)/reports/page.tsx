import type { Metadata } from "next";
import { webReports } from "@/lib/web-reports";
import { FinanceCards, ShiftCard } from "../finance-cards";
import Link from "next/link";
import { Suspense } from "react";
import { DateRangePicker } from "@/app/_components/date-range-picker";
import { Icon3D, type Icon3DName } from "@/app/_components/ui/icon-3d";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { fmtYmd, parseRange, presetLabel } from "@/lib/date-range";
import { has, requireShop } from "@/lib/session";
import { change } from "@/lib/shop-dashboard-data";
import { shopMoney } from "@/lib/shop-settings";
import { BranchCompare } from "./branch-compare";
import { ExportButtons } from "./export-buttons";
import { ReportsView } from "./reports-view";

export const metadata: Metadata = { title: "အစီရင်ခံစာ — EasyPOS" };

export default function ReportsPage({ searchParams }: PageProps<"/app/reports">) {
  return (
    <Suspense fallback={<ReportsSkeleton />}>
      <ReportsBody searchParams={searchParams} />
    </Suspense>
  );
}

async function ReportsBody({ searchParams }: { searchParams: PageProps<"/app/reports">["searchParams"] }) {
  const { shop, actor, shops } = await requireShop({ perm: "reports" });
  const m = shopMoney(shop);
  const showCost = has(actor, "viewCost");
  const sp = await searchParams;
  const range = parseRange(sp.range || sp.from ? sp : { range: "month" });
  const { data, ops, finance, family, stock, credit } = await webReports(shop.id, shops, range, {
    owner: actor.kind === "owner", actorId: actor.id, refund: has(actor, "refund"),
  }, showCost);
  const closed = ops.shifts.filter(s => s.closed);
  const difference = closed.reduce((sum, s) => sum + (s.difference ?? 0), 0);
  const query = range.preset === "custom" ? `from=${range.from}&to=${range.to}` : `range=${range.preset}`;
  const period = range.preset === "custom" ? `${fmtYmd(range.from)} – ${fmtYmd(range.to)}` : presetLabel[range.preset];
  const s = data.summary;
  const p = data.previous;

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-[clamp(1.3rem,2.4vw,1.7rem)] leading-normal">အစီရင်ခံစာ</h1>
          <p className="text-[13.5px] text-ink-dim">
            <span className="num">
              {fmtYmd(range.from, true)} – {fmtYmd(range.to, true)}
            </span>{" "}
            · {showCost ? "ရောင်းရငွေ၊ အမြတ်၊ ပစ္စည်း၊ ငွေဝင်" : "ရောင်းရငွေ၊ ပစ္စည်း၊ ငွေဝင်"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
          <Link
            href={`/app/print/z-report?date=${range.to}`}
            className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full bg-white px-4 text-[14px] font-semibold text-pink-700 ring-1 ring-black/10 hover:bg-pink-50"
          >
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M7 8V3h10v5M7 17H5a2 2 0 01-2-2v-5a2 2 0 012-2h14a2 2 0 012 2v5a2 2 0 01-2 2h-2M7 14h10v7H7z" />
            </svg>
            နေ့ချုပ် (Z-report) print
          </Link>
          <ExportButtons query={query} />
          <DateRangePicker value={range} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Tile icon="money-bag" tint="bg-pink-50" label="အသားတင်ရောင်းရငွေ" value={m.fmt(s.revenue)} unit={m.unit} delta={change(s.revenue, p.revenue)} />
        {showCost ? (
          <Tile
            icon="chart-up"
            tint="bg-emerald-50"
            label="အသားတင်အမြတ်"
            value={m.fmt(s.profit)}
            unit={m.unit}
            delta={change(s.profit, p.profit)}
            sub={s.margin === null ? "Net Margin —" : `Net Margin ${s.margin}%`}
          />
        ) : (
          <Tile icon="check" tint="bg-emerald-50" label="ငွေ ရပြီး" value={m.fmt(s.revenue - s.due)} unit={m.unit} sub="အကြွေး မပါ" />
        )}
        <Tile
          icon="cart"
          tint="bg-sky-50"
          label="အော်ဒါ"
          value={new Intl.NumberFormat("en-US").format(s.orders)}
          unit="ခု"
          delta={change(s.orders, p.orders)}
          sub={`ပျမ်းမျှ ${m.amt(s.orders ? Math.round(s.revenue / s.orders) : 0)}`}
        />
        <Tile icon="memo" tint="bg-violet-50" label="အကြွေး ပေးထား" value={m.fmt(s.due)} unit={m.unit} sub={s.discount ? `လျှော့စျေး ${m.amt(s.discount)}` : undefined} />
        <Tile icon="clipboard" tint="bg-rose-50" label="ပြန်အမ်းငွေ" value={m.fmt(s.refunds)} unit={m.unit} sub={`လဲလှယ်ရငွေ ${m.amt(s.extra)}`} />
        {showCost && <Tile icon="receipt" tint="bg-amber-50" label="ဆိုင်အသုံးစရိတ်" value={m.fmt(s.expenses)} unit={m.unit} sub={`အကြမ်းအမြတ် ${m.amt(s.grossProfit)}`} />}
        <Tile icon="people" tint="bg-sky-50" label="လက်ရှိ ရရန်ကျန် အကြွေး" value={m.fmt(credit)} unit={m.unit} />
        <Tile icon="package" tint="bg-amber-50" label={showCost ? "လက်ရှိ Stock တန်ဖိုး" : "လက်ရှိ Stock"} value={showCost ? m.fmt(stock.value) : String(stock.units)} unit={showCost ? m.unit : "ခု"} />
        {ops.owner && <>
          <Tile icon="truck" tint="bg-sky-50" label="ကုန်ဝယ်ယူမှု" value={m.fmt(ops.total.purchases)} unit={m.unit} sub={`ဝယ်စဉ်ပေးငွေ ${m.amt(ops.total.paid)}`} />
          <Tile icon="store" tint="bg-violet-50" label={`Supplier ပေးရန်ကျန် · ${fmtYmd(range.to)}`} value={m.fmt(ops.suppliers.reduce((sum,v) => sum + v.balance, 0))} unit={m.unit} sub={`အကြွေးဆပ်ငွေ ${m.amt(ops.total.settlements)}`} />
          <Tile icon="money-bag" tint="bg-pink-50" label="အသားတင်ငွေစီးဆင်းမှု" value={m.fmt(finance.flow.net)} unit={m.unit} />
        </>}
        <Tile icon="credit-card" tint="bg-emerald-50" label={ops.owner ? "Shift ငွေပို / လို" : "ကိုယ့် Shift ငွေပို / လို"} value={m.fmt(difference)} unit={m.unit} sub={`ပိတ်ပြီး ${closed.length} · ဖွင့်ထား ${ops.shifts.length - closed.length}`} />
      </div>

      {family.length ? <BranchCompare rows={family} m={m} current={shop.id} period={period} /> : null}

      <ReportsView data={data} period={period} fileTag={`${range.from}_${range.to}`} showCost={showCost} operations={<>
        <FinanceCards d={finance} ops={ops} period={period} m={m} />
        <ShiftCard ops={ops} period={period} m={m} />
      </>} />
    </div>
  );
}

function Tile({ icon, tint, label, value, unit, sub, delta }: { icon: Icon3DName; tint: string; label: string; value: string; unit: string; sub?: string; delta?: number | null }) {
  return (
    <div className="flex min-w-0 flex-col [overflow-wrap:anywhere] rounded-3xl bg-white p-4 ring-1 ring-black/[.06] sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${tint}`}>
          <Icon3D name={icon} size={32} />
        </span>
        {delta !== undefined && delta !== null ? (
          <span
            className={`inline-flex items-center gap-0.5 whitespace-nowrap rounded-full px-2 py-1 text-[12px] font-semibold ${delta >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}
            title="အရင် ကာလနဲ့ ယှဉ်ရင်"
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d={delta >= 0 ? "M7 14l5-5 5 5" : "M7 10l5 5 5-5"} />
            </svg>
            <span className="num">{Math.abs(delta)}%</span>
            <span className="sr-only">{delta >= 0 ? "တက်" : "ကျ"} (အရင် ကာလနဲ့ ယှဉ်ရင်)</span>
          </span>
        ) : null}
      </div>
      <p className="mt-3 text-[13px] leading-normal text-ink-dim">{label}</p>
      <p className="mt-0.5 flex flex-wrap items-baseline gap-x-1">
        <span className="num text-[21px] font-bold leading-tight sm:text-[25px]">{value}</span>
        <span className="text-[12.5px] text-ink-dim">{unit}</span>
      </p>
      {sub ? <p className="num mt-auto leading-loose pt-1.5 text-[12.5px] text-ink-dim">{sub}</p> : null}
    </div>
  );
}

function ReportsSkeleton() {
  return (
    <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="space-y-1.5">
          <Skeleton className="h-7 w-36" />
          <Skeleton className="h-4 w-64" />
        </div>
        <Skeleton className="h-[54px] w-full max-w-[600px] rounded-2xl" />
      </div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {Array.from({length: 12}, (_,i) => i).map((i) => (
          <Skeleton key={i} className="h-[150px] rounded-3xl" />
        ))}
      </div>
      <Skeleton className="h-[100px] w-full rounded-2xl sm:h-[52px] sm:w-[620px]" />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Skeleton className="h-[440px] rounded-3xl md:col-span-2" />
        <Skeleton className="h-[440px] rounded-3xl" />
        <Skeleton className="h-[520px] rounded-3xl md:col-span-2 xl:col-span-3" />
      </div>
    </div>
  );
}
