import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { DateRangePicker } from "@/app/_components/date-range-picker";
import { Card } from "@/app/_components/ui/card";
import { Icon3D, type Icon3DName } from "@/app/_components/ui/icon-3d";
import { ItemThumb } from "@/app/_components/ui/item-thumb";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { fmtYmd, parseRange, presetLabel, startOf, todayYmd } from "@/lib/date-range";
import type { Money } from "@/lib/currency";
import { has, requireShop } from "@/lib/session";
import { dashboardFinance } from "@/lib/dashboard-finance";
import { methodLabel, MethodMark } from "@/app/_components/payment-method";
import { change } from "@/lib/shop-dashboard-data";
import { getExtrasSummary } from "@/lib/extras-data";
import { getOpenPending } from "@/lib/pending-data";
import { ExtrasBreakdown } from "@/app/_components/extras-breakdown";
import { businessTypeLabel } from "@/lib/shop-labels";
import { shopMoney } from "@/lib/shop-settings";
import { dueState } from "@/lib/billing";
import { BusyHours, MoneyBars, MoneyTrend, PaymentDonut } from "./dashboard-charts";

export default function ShopHome({ searchParams }: PageProps<"/app">) {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <Home searchParams={searchParams} />
    </Suspense>
  );
}

async function Home({ searchParams }: { searchParams: PageProps<"/app">["searchParams"] }) {
  const { actor, shop } = await requireShop();
  const m = shopMoney(shop);
  // Staff without the reports permission start at the till.
  if (!has(actor, "reports")) redirect("/app/pos");
  const range = parseRange(await searchParams);
  const cost = has(actor, "viewCost");
  const owner = actor.kind === "owner";
  const [d, extras, held] = await Promise.all([
    dashboardFinance(shop.id, range, { owner, actorId: actor.id, refund: actor.perms.refund }, cost),
    getExtrasSummary(shop.id, range), getOpenPending(shop.id),
  ]);
  const { total, suppliers, shifts } = d.ops;
  const closed = shifts.filter(s => s.closed);
  const difference = closed.reduce((sum, s) => sum + (s.difference ?? 0), 0);
  const heldSum = held.reduce((t, b) => t + b.total, 0);
  const heldOld = held.filter((b) => b.minutesAgo >= 24 * 60).length;
  const extrasDelta = change(extras.total, extras.previous);
  const today = todayYmd();
  const demoLeft = shop.status === "demo" && shop.trialEndsAt ? Math.ceil((shop.trialEndsAt.getTime() - startOf(today).getTime()) / 86_400_000) : null;
  // Package expiry, shown to the owner only (staff can't renew).
  const due = actor.kind === "owner" && shop.status === "active" ? dueState(shop.paidUntil) : null;
  const period = range.preset === "custom" ? `${fmtYmd(range.from)} – ${fmtYmd(range.to)}` : presetLabel[range.preset];
  return (
    <div className="space-y-5 sm:space-y-6">
      {/* heading + period filter (applies to profit, orders and everything below) */}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[clamp(1.1rem,2vw,1.35rem)] leading-normal">
            <span className="min-w-0 truncate">{shop.name}</span>
            <span className="hidden whitespace-nowrap rounded-full bg-white px-2 py-0.5 text-[11.5px] font-semibold text-ink-dim ring-1 ring-black/[.06] sm:inline">
              {businessTypeLabel[shop.businessType]}
            </span>
          </h1>
          <p className="truncate text-[13px] text-ink-dim">မင်္ဂလာပါ၊ {actor.name}</p>
        </div>
        <DateRangePicker value={range} />
      </div>

      {demoLeft !== null ? (
        <p className={`rounded-2xl px-4 py-3 text-[14px] font-semibold ${demoLeft > 0 ? "bg-amber-50 text-amber-800" : "bg-red-50 text-red-700"}`}>
          {demoLeft > 0 ? (
            <>
              Demo ကျန်ချိန် <span className="num">{demoLeft}</span> ရက်။ ဆက်သုံးချင်ရင် EasyPOS ကို ဆက်သွယ်ပါ။
            </>
          ) : (
            "Demo ကုန်သွားပါပြီ။ ဆက်သုံးဖို့ EasyPOS ကို ဆက်သွယ်ပါ။"
          )}
        </p>
      ) : null}

      {due && (due.state === "soon" || due.state === "overdue") ? (
        <p role="status" className={`rounded-2xl px-4 py-3 text-[14px] font-semibold leading-relaxed ${due.state === "soon" ? "bg-amber-50 text-amber-800" : "bg-red-50 text-red-700"}`}>
          {due.state === "soon" ? (
            due.days === 0 ? (
              "သက်တမ်း ဒီနေ့ ကုန်မယ်။ ဆက်သုံးဖို့ EasyPOS ကို ငွေလွှဲပြီး ဆက်သွယ်ပါ။"
            ) : (
              <>
                သက်တမ်း <span className="num">{due.days}</span> ရက် ကျန်တယ်။ ဆက်သုံးဖို့ EasyPOS ကို ငွေလွှဲပြီး ဆက်သွယ်ပါ။
              </>
            )
          ) : (
            <>
              သက်တမ်း ကုန်တာ <span className="num">{due.days}</span> ရက် ရှိပြီ။ ဆိုင် မပိတ်ခင် EasyPOS ကို ငွေလွှဲပြီး ဆက်သွယ်ပါ။
            </>
          )}
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <TodayHero today={d.today} yesterday={d.yesterday} showProfit={cost} m={m} />
        <Kpi icon="money-bag" tint="bg-pink-50" label={`အသားတင်ရောင်းရငွေ · ${period}`} value={m.fmt(d.totals.revenue)} unit={m.unit} delta={change(d.totals.revenue, d.previous.revenue)}>
          ပြန်အပ်၊ လဲလှယ်ပြီး
        </Kpi>
        {cost && (
          <Kpi icon="chart-up" tint="bg-emerald-50" label={`အသားတင်အမြတ် · ${period}`} value={m.fmt(d.totals.profit)} unit={m.unit} delta={change(d.totals.profit, d.previous.profit)}>
            Net Margin <span className="num ml-1 font-semibold text-pink-950">{d.totals.margin === null ? "—" : d.totals.margin + "%"}</span>
          </Kpi>
        )}
        <Kpi icon="cart" tint="bg-sky-50" label={`အော်ဒါ · ${period}`} value={count(d.totals.orders)} unit="ခု" delta={change(d.totals.orders, d.previous.orders)}>
          ပျမ်းမျှ <span className="num mx-1 font-semibold text-pink-950">{m.fmt(d.totals.orders ? Math.round(d.totals.revenue / d.totals.orders) : 0)}</span> {m.unit}
        </Kpi>
        <Kpi icon="package" tint="bg-amber-50" label={cost ? "Stock တန်ဖိုး (ဝယ်ရင်း)" : "Stock ရှိတာ"} value={cost ? m.fmt(d.stock.value) : count(d.stock.units)} unit={cost ? m.unit : "ခု"}>
          {cost ? (
            <>
              <span className="num mr-1 font-semibold text-pink-950">{count(d.stock.units)}</span> ခု
            </>
          ) : (
            "လက်ရှိ"
          )}
          {d.stock.low ? (
            <Link href="#low-stock" className="ml-1.5 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-red-50 px-2 py-0.5 font-semibold text-red-700">
              <WarnIcon /> နည်းနေ <span className="num">{d.stock.low}</span>
            </Link>
          ) : null}
        </Kpi>
        <Kpi icon="memo" tint="bg-violet-50" label="လက်ရှိ ရရန်ကျန် အကြွေး" value={m.fmt(d.creditTotal)} unit={m.unit}>
          <span className="num mr-1 font-semibold text-pink-950">{d.debtorCount}</span> ယောက်
          {d.overdueCount ? (
            <Link href="#credit" className="ml-1.5 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-red-50 px-2 py-0.5 font-semibold text-red-700">
              <ClockIcon /> ရက်လွန် <span className="num">{d.overdueCount}</span>
            </Link>
          ) : null}
        </Kpi>
        {cost && <Kpi icon="receipt" tint="bg-amber-50" label="ဆိုင်အသုံးစရိတ်" value={m.fmt(total.expenses)} unit={m.unit}>
          အကြမ်းအမြတ် {m.amt(d.totals.gross)}
        </Kpi>}
        <Kpi icon="clipboard" tint="bg-rose-50" label="ပြန်အမ်းငွေ" value={m.fmt(total.refunds)} unit={m.unit}>
          လဲလှယ်ရငွေ {m.amt(total.extra)}
        </Kpi>
        {owner && <>
          <Kpi icon="truck" tint="bg-sky-50" label="ကုန်ဝယ်ယူမှု" value={m.fmt(total.purchases)} unit={m.unit}>
            ဝယ်စဉ်ပေးငွေ {m.amt(total.paid)}
          </Kpi>
          <Kpi icon="store" tint="bg-violet-50" label={`Supplier ပေးရန်ကျန် · ${fmtYmd(range.to)}`} value={m.fmt(suppliers.reduce((sum, v) => sum + v.balance, 0))} unit={m.unit}>
            အကြွေးဆပ်ငွေ {m.amt(total.settlements)}
          </Kpi>
        </>}
        <Kpi icon="credit-card" tint="bg-emerald-50" label={owner ? "Shift ငွေပို / လို" : "ကိုယ့် Shift ငွေပို / လို"} value={difference > 0 ? "+" + m.fmt(difference) : m.fmt(difference)} unit={m.unit}>
          ပိတ်ပြီး {closed.length} · ဖွင့်ထား {shifts.length - closed.length}
        </Kpi>
      </div>

      {held.length ? (
        <Link
          href="/app/orders"
          className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-3xl bg-amber-50 px-4 py-3 ring-1 ring-amber-200 transition-colors hover:bg-amber-100/70 sm:px-5"
        >
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white">
            <Icon3D name="hourglass" size={28} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[14.5px] font-semibold text-amber-950">
              Pending ဘေလ် <span className="num">{held.length}</span> ခု · <span className="num">{m.fmt(heldSum)}</span> {m.unit} ငွေမရှင်းရသေး
            </span>
            <span className="block text-[12.5px] leading-[1.6] text-amber-900/80">ရောင်းရငွေထဲ မပါသေးပါ — ငွေရှင်းမှ ဝင်မယ်</span>
          </span>
          {heldOld ? (
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-red-50 px-2.5 py-1 text-[12.5px] font-semibold text-red-700 ring-1 ring-red-200">
              <ClockIcon /> ၁ ရက်ကျော် <span className="num">{heldOld}</span>
            </span>
          ) : null}
          <span className="whitespace-nowrap text-[13.5px] font-semibold text-amber-900">ကြည့်မယ် →</span>
        </Link>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Card title="အရောင်း လမ်းကြောင်း" icon="bar-chart" hint={period} className="md:col-span-2">
          <MoneyTrend buckets={d.trend} granularity={d.granularity} showProfit={cost} />
        </Card>

        {owner && <Card title="ဆိုင်အသုံးစရိတ်" icon="receipt" hint={m.amt(total.expenses)}>
          <MoneyBars caption="အမျိုးအစားအလိုက် အသုံးစရိတ်" rows={d.categories} />
        </Card>}
        {owner && <Card title="ငွေဝင် / ငွေထွက်" icon="money-bag" hint={period}>
          <MoneyBars caption="ငွေဝင် / ငွေထွက်" rows={[{ label: "ငွေဝင်", amount: d.flow.incoming }, { label: "ငွေထွက်", amount: d.flow.outgoing }]} />
          <div className="mt-3 rounded-2xl bg-pink-50 p-4 text-sm leading-loose">
            <p>အသားတင်ငွေစီးဆင်းမှု</p>
            <strong className="num text-xl">{m.amt(d.flow.net)}</strong>
            <p>ငွေအံဆွဲ အပြောင်းအလဲ {m.amt(d.drawerReceipts + total.cash)}</p>
          </div>
        </Card>}
        {owner && <Card title="နည်းလမ်းအလိုက် အသားတင်ငွေ" hint={period} className="min-w-0 md:col-span-2 xl:col-span-1">
          <dl className="divide-y divide-black/5">
            {d.methods.map(p => (
              <div key={p.method} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm leading-loose">
                <dt className="flex items-center gap-2"><MethodMark id={p.method} size={26} />{methodLabel(p.method)}</dt>
                <dd className="num font-semibold">{m.amt(p.net)}</dd>
              </div>
            ))}
          </dl>
        </Card>}
        <Card title="အရောင်းနှင့် အကြွေးရငွေ" icon="credit-card" hint={m.amt(d.payments.reduce((s, p) => s + p.amount, 0))}>
          <PaymentDonut data={d.payments} />
        </Card>

        <Card title="အရောင်းရဆုံး Top 5" icon="trophy" hint={period}>
          <TopItems items={d.top} m={m} />
        </Card>

        <Card title="အလုပ်များတဲ့ အချိန်" icon="alarm" hint={period} className="md:col-span-2">
          <BusyHours hours={d.hours} />
        </Card>

        <Card id="low-stock" title="Stock နည်းနေတာ" icon="warning" className="scroll-mt-24" action={<SeeAll href="/app/inventory" />}>
          <LowStock items={d.lowStock} />
        </Card>

        <Card id="credit" title="အကြွေး ရရန်" icon="memo" className="scroll-mt-24" action={<SeeAll href="/app/credit" />}>
          <Debtors list={d.debtors} m={m} />
        </Card>

        <Card title="ဘေလ်အပိုကြေး" icon="receipt" className="md:col-span-2 xl:col-span-1" action={<SeeAll href="/app/extras" />}>
          <p className="mb-4 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="num text-[26px] font-bold leading-tight">{m.fmt(extras.total)}</span>
            <span className="text-[12.5px] text-ink-dim">{m.unit} · ဘေလ် {extras.orders} စောင်</span>
            {extrasDelta !== null ? (
              <span className={`num whitespace-nowrap rounded-full px-2 py-0.5 text-[12px] font-semibold ${extrasDelta >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`} title="အရင် ကာလနဲ့ ယှဉ်ရင်">
                {extrasDelta >= 0 ? "↑" : "↓"} {Math.abs(extrasDelta)}%
              </span>
            ) : null}
          </p>
          <ExtrasBreakdown rows={extras.byLabel} limit={4} m={m} />
        </Card>

        {shifts.length > 0 && (
          <Card title={owner ? "ငွေကိုင် Shift များ" : "ကိုယ့် Shift များ"} icon="clipboard" hint={period} className="md:col-span-2 xl:col-span-3">
            <div className="max-h-80 divide-y divide-black/5 overflow-y-auto">
              {shifts.slice().reverse().map((shift, i) => (
                <div key={i} className="grid grid-cols-2 gap-3 py-3 text-sm leading-loose [overflow-wrap:anywhere] md:grid-cols-5">
                  <div>
                    <strong>{shift.by}</strong>
                    <p className="text-xs leading-loose text-ink-dim">{shift.opened.toLocaleString("en-GB", { timeZone: "Asia/Yangon", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</p>
                  </div>
                  {([["အဖွင့်ငွေ", shift.opening], ["ရှိရမည့်ငွေ", shift.target], ["ရေတွက်ငွေ", shift.counted], ["ပို / လို", shift.difference]] as const).map(([name, value]) => (
                    <div key={name}>
                      <p className="text-ink-dim">{name}</p>
                      <strong className="num">{value === null ? (!shift.closed && name === "ပို / လို" ? "ဖွင့်ထား" : "—") : m.amt(value)}</strong>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </Card>
        )}
        <Card title="နောက်ဆုံး အော်ဒါများ" icon="clipboard" className="md:col-span-2 xl:col-span-3" action={<SeeAll href="/app/orders" />}>
          <Recent list={d.recent} m={m} />
        </Card>
      </div>
    </div>
  );
}

/* ---------- hero + tiles ---------- */

function TodayHero({ today, yesterday, showProfit, m }: { today: { revenue: number; profit: number; orders: number }; yesterday: { revenue: number }; showProfit: boolean; m: Money }) {
  const delta = change(today.revenue, yesterday.revenue);
  return (
    <section className="relative col-span-2 overflow-hidden rounded-3xl bg-[#141012] p-5 text-white sm:p-7 xl:row-span-2">
      <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-pink-500/35 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-28 -left-16 h-64 w-64 rounded-full bg-fuchsia-500/15 blur-3xl" />
      <Icon3D name="money-bag" size={72} className="absolute right-4 top-4 drop-shadow-[0_12px_20px_rgba(0,0,0,.35)] sm:right-6 sm:top-6" />

      <div className="relative flex h-full flex-col">
        <p className="pr-16 text-[14px] font-semibold text-white/70">ဒီနေ့ အသားတင်ရောင်းရငွေ</p>
        <p className="mt-2 flex flex-wrap items-baseline gap-x-2 pr-20">
          <span className="num text-[clamp(2.1rem,5vw,3rem)] font-bold leading-none [overflow-wrap:anywhere]">{m.fmt(today.revenue)}</span>
          <span className="text-[15px] font-semibold text-white/60">{m.unit}</span>
        </p>
        <p className="mt-3 flex flex-wrap items-center gap-2 text-[13px]">
          {delta === null ? (
            <span className="text-white/60">မနေ့က ဒီအချိန်ထိ အရောင်း မရှိခဲ့ပါ</span>
          ) : (
            <>
              <span
                className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 font-semibold ${delta >= 0 ? "bg-emerald-400/15 text-emerald-300" : "bg-red-400/15 text-red-300"}`}
              >
                <Arrow up={delta >= 0} />
                <span className="num">{Math.abs(delta)}%</span>
              </span>
              <span className="text-white/60">မနေ့က ဒီအချိန်နဲ့ ယှဉ်ရင်</span>
            </>
          )}
        </p>

        <dl className={`mt-6 grid gap-2 sm:gap-3 xl:mt-auto ${showProfit ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2"}`}>
          {[
            ["အော်ဒါ", count(today.orders), "ခု"],
            ...(showProfit ? [["အသားတင်အမြတ်", m.fmt(today.profit), m.unit]] : []),
            ["ပျမ်းမျှ", m.fmt(today.orders ? Math.round(today.revenue / today.orders) : 0), m.unit],
          ].map(([k, v, u]) => (
            <div key={k} className={`min-w-0 rounded-2xl bg-white/[.07] px-3 py-3 ring-1 ring-white/10 sm:px-4 ${k === "အသားတင်အမြတ်" ? "col-span-2 row-start-1 sm:col-span-1 sm:row-auto" : ""}`}>
              <dt className="text-[12px] text-white/60">{k}</dt>
              <dd className="mt-1 [overflow-wrap:anywhere]">
                <span className="num text-[17px] font-bold sm:text-[19px]">{v}</span> <span className="text-[11.5px] text-white/50">{u}</span>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function Kpi({ icon, tint, label, value, unit, delta, children }: { icon: Icon3DName; tint: string; label: string; value: string; unit: string; delta?: number | null; children?: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col rounded-3xl bg-white p-4 [overflow-wrap:anywhere] ring-1 ring-black/[.06] sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${tint}`}>
          <Icon3D name={icon} size={32} />
        </span>
        {delta !== undefined && delta !== null ? (
          <span
            className={`inline-flex items-center gap-0.5 whitespace-nowrap rounded-full px-2 py-1 text-[12px] font-semibold ${delta >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}
            title="အရင် ကာလနဲ့ ယှဉ်ရင်"
          >
            <Arrow up={delta >= 0} />
            <span className="num">{Math.abs(delta)}%</span>
          </span>
        ) : null}
      </div>
      <p className="mt-3 text-[13px] leading-normal text-ink-dim">{label}</p>
      <p className="mt-0.5 flex flex-wrap items-baseline gap-x-1">
        <span className="num text-[22px] font-bold leading-tight sm:text-[26px]">{value}</span>
        <span className="text-[12.5px] text-ink-dim">{unit}</span>
      </p>
      {children ? <p className="mt-auto flex flex-wrap items-center gap-y-1 pt-2 text-[12.5px] text-ink-dim">{children}</p> : null}
    </div>
  );
}

/* ---------- lists ---------- */

function TopItems({ items, m }: { m: Money; items: { name: string; itemId: string | null; imageUrl: string | null; qty: number; revenue: number; profit: number }[] }) {
  if (!items.length) return <Empty icon="trophy" text="ဒီကာလ အရောင်း မရှိသေးပါ" />;
  const max = items[0].revenue || 1;
  return (
    <ol className="space-y-1">
      {items.map((it, i) => {
        const body = (
          <>
            {/* Product photo with the place on its corner: medals for 1–3, a number from 4. */}
            <span className="relative shrink-0">
              <ItemThumb src={it.imageUrl} name={it.name} size={48} className="rounded-2xl ring-1 ring-black/[.05]" />
              {i < 3 ? (
                <span className="absolute -left-2 -top-2">
                  <Icon3D name={(["medal-1", "medal-2", "medal-3"] as const)[i]} size={24} />
                </span>
              ) : (
                <span className="num absolute -left-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-white text-[11px] font-bold text-ink-dim shadow-sm ring-1 ring-black/10">{i + 1}</span>
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-2">
                <span className="truncate text-[14px] font-semibold leading-[1.6]">{it.name}</span>
                <span className="num shrink-0 text-[14px] font-bold">{m.fmt(it.revenue)}</span>
              </span>
              <span className="mt-1 flex items-center gap-2">
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#f4f1f2]">
                  <span className="block h-full rounded-full bg-pink-500" style={{ width: `${Math.max(4, (it.revenue / max) * 100)}%` }} />
                </span>
                <span className="num shrink-0 whitespace-nowrap text-[12px] text-ink-dim">{count(it.qty)} ခု</span>
              </span>
            </span>
          </>
        );
        const row = `flex items-center gap-3 rounded-2xl px-2.5 py-2 ${i === 0 ? "bg-amber-50/70" : ""}`;
        return (
          <li key={it.name}>
            {it.itemId ? (
              <Link href={`/app/products/${it.itemId}`} className={`${row} transition-colors hover:bg-[#f6f4f5]`}>
                {body}
              </Link>
            ) : (
              <div className={row}>{body}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function LowStock({ items }: { items: { id: string; name: string; stock: number | null; lowStockAt: number; unit: string; imageUrl: string | null }[] }) {
  if (!items.length) return <Empty icon="check" text="Stock အားလုံး လုံလောက်ပါတယ်" />;
  return (
    <ul className="space-y-1">
      {items.map((it) => {
        const left = it.stock ?? 0;
        const out = left <= 0;
        return (
          <li key={it.id}>
            <Link href={`/app/products/${it.id}`} className="flex items-center gap-3 rounded-2xl px-2.5 py-2 transition-colors hover:bg-[#f6f4f5]">
              <span className="relative shrink-0">
                <ItemThumb src={it.imageUrl} name={it.name} size={44} className={`rounded-2xl ring-1 ring-black/[.05] ${out ? "opacity-60 grayscale" : ""}`} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-[14px] font-semibold leading-[1.6]">{it.name}</span>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[12px] font-semibold ${out ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"}`}
                  >
                    <WarnIcon />
                    {out ? (
                      "ကုန်ပြီ"
                    ) : (
                      <>
                        ကျန် <span className="num">{left}</span> {it.unit}
                      </>
                    )}
                  </span>
                </span>
                <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[#f4f1f2]">
                  <span
                    className={`block h-full rounded-full ${out ? "bg-red-500" : "bg-amber-400"}`}
                    style={{ width: `${Math.min(100, Math.max(3, (left / Math.max(1, it.lowStockAt * 2)) * 100))}%` }}
                  />
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function Debtors({ list, m }: { m: Money; list: { id: string; name: string; phone: string | null; owed: number; overdueDays: number; sinceDays: number }[] }) {
  if (!list.length) return <Empty icon="check" text="အကြွေး ကျန်တဲ့သူ မရှိပါ" />;
  return (
    <ul className="divide-y divide-black/[.06]">
      {list.map((c) => (
        <li key={c.id} className="flex items-center gap-3 py-2.5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-violet-50 text-[14px] font-bold text-violet-700">{Array.from(c.name)[0]}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14px] font-semibold">{c.name}</span>
            {c.overdueDays > 0 ? (
              <span className="inline-flex items-center gap-1 whitespace-nowrap text-[12px] font-semibold text-red-700">
                <ClockIcon /> <span className="num">{c.overdueDays}</span> ရက် လွန်
              </span>
            ) : (
              <span className="text-[12px] text-ink-dim">
                <span className="num">{c.sinceDays}</span> ရက်အတွင်း
              </span>
            )}
          </span>
          <span className="num shrink-0 text-[14px] font-bold">{m.fmt(c.owed)}</span>
          {c.phone ? (
            <a
              href={`tel:${c.phone}`}
              aria-label={`${c.name} ကို ဖုန်းခေါ်မယ်`}
              title="ဖုန်းခေါ်မယ်"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-ink-dim ring-1 ring-black/[.06] hover:bg-[#f6f4f5] hover:text-pink-700"
            >
              <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2" />
              </svg>
            </a>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

const count = (n: number) => new Intl.NumberFormat("en-US").format(n);

function ago(min: number) {
  if (min < 1) return "အခုလေးတင်";
  if (min < 60) return `${min} မိနစ်က`;
  if (min < 1440) return `${Math.floor(min / 60)} နာရီက`;
  return `${Math.floor(min / 1440)} ရက်က`;
}

function Recent({
  list,
  m,
}: {
  m: Money;
  list: { id: string; total: number; due: number; items: number; minutesAgo: number; customer: string | null; staff: string | null; lines: { name: string; img: string | null }[] }[];
}) {
  if (!list.length) return <Empty icon="cart" text="အော်ဒါ မရှိသေးပါ — “ရောင်းမယ်” နဲ့ စပါ" />;
  return (
    // Two columns only when the card itself is wide (full-width row on tablet).
    <div className="@container">
      <ul className="grid gap-x-6 @[560px]:grid-cols-2 @[960px]:grid-cols-3">
        {list.map((r) => {
          const first = r.lines[0];
          const more = Math.max(0, r.items - 1);
          return (
            <li key={r.id} className="border-b border-black/[.06]">
              <Link href={`/app/orders/${r.id}`} className="-mx-2 flex items-center gap-3 rounded-2xl px-2 py-3 transition-colors hover:bg-[#f6f4f5]">
                {/* First product's photo; a second one peeks out behind when the order has more. */}
                <span className="relative h-11 w-11 shrink-0">
                  {r.lines[1] ? <ItemThumb src={r.lines[1].img} name={r.lines[1].name} size={36} className="absolute -right-1 -top-1 rounded-xl opacity-70 ring-2 ring-white" /> : null}
                  <ItemThumb src={first?.img ?? null} name={first?.name ?? "?"} size={40} className="absolute bottom-0 left-0 rounded-xl ring-2 ring-white" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold leading-[1.6]">{r.customer ?? "လမ်းသွား ဖောက်သည်"}</span>
                  {first ? (
                    <span className="block truncate text-[12.5px] leading-[1.6] text-ink-dim">
                      {first.name}
                      {more ? <span className="num"> +{more}</span> : null}
                    </span>
                  ) : null}
                  <span className="block truncate text-[12px] leading-[1.6] text-ink-dim">
                    {ago(r.minutesAgo)}
                    {r.staff ? (
                      <>
                        {" · "}
                        <span className="font-semibold text-pink-950/70">{r.staff}</span>
                      </>
                    ) : null}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="num block text-[14px] font-bold">{m.fmt(r.total)}</span>
                  {r.due ? <span className="whitespace-nowrap text-[11.5px] font-semibold text-violet-700">အကြွေး {m.fmt(r.due)}</span> : null}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ---------- small bits ---------- */

function SeeAll({ href }: { href: string }) {
  return (
    <Link href={href} className="-my-2 inline-flex h-11 items-center whitespace-nowrap rounded-full px-3 text-[13px] font-semibold text-pink-600 hover:bg-pink-50">
      အားလုံး →
    </Link>
  );
}

function Empty({ icon, text }: { icon: Icon3DName; text: string }) {
  return (
    <div className="grid place-items-center gap-2 py-8 text-center">
      <Icon3D name={icon} size={56} />
      <p className="text-[14px] text-ink-dim">{text}</p>
    </div>
  );
}

function Arrow({ up }: { up: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={up ? "M7 14l5-5 5 5" : "M7 10l5 5 5-5"} />
    </svg>
  );
}

function WarnIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 4l9 16H3zM12 10v4M12 17h.01" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4l3 2" />
    </svg>
  );
}

/* ---------- loading ---------- */

function HomeSkeleton() {
  return (
    <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="space-y-1.5">
          <Skeleton className="h-6 w-52" />
          <Skeleton className="h-4 w-32" />
        </div>
        <Skeleton className="h-[54px] w-full max-w-[600px] rounded-2xl" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Skeleton className="col-span-2 h-[248px] rounded-3xl xl:row-span-2 xl:h-auto" />
        {Array.from({ length: 10 }, (_, i) => i).map((i) => (
          <Skeleton key={i} className="h-[172px] rounded-3xl" />
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Skeleton className="h-[440px] rounded-3xl md:col-span-2" />
        {/* payment, top 5, busy hours (wide), low stock, credit, extras, recent (full row) */}
        {["", "", "md:col-span-2 xl:col-span-1", "", "", "md:col-span-2", "", "", "md:col-span-2 xl:col-span-1", "md:col-span-2 xl:col-span-3"].map((span, i) => (
          <Skeleton key={i} className={`h-[360px] rounded-3xl ${span}`} />
        ))}
      </div>
    </div>
  );
}
