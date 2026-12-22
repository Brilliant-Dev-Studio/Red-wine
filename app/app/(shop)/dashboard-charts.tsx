"use client";

import { useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, LabelList, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { axisTick, TableView, Tip } from "@/app/_components/charts/chart-bits";
import { CATEGORICAL, CHART_INK, SERIES_SINGLE } from "@/lib/chart-colors";
import { useMoney } from "@/app/_components/money";
import { fmtYmd } from "@/lib/date-range";

/* Shop dashboard charts. Rules: "Charts" in AGENTS.md — one measure per
   chart, brand pink for a single series, ink-coloured text, tooltip + table. */

type Bucket = { from: string; to: string; revenue: number; profit: number; gross?: number; orders: number };

const label = (b: Bucket) => (b.from === b.to ? fmtYmd(b.from) : `${fmtYmd(b.from)} – ${fmtYmd(b.to)}`);
const short = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M` : n >= 1000 ? `${Math.round(n / 1000)}K` : String(n));

const count = new Intl.NumberFormat("en-US");

/** `unit: null` = money (the shop's currency unit). */
const MEASURES = {
  revenue: { tab: "ရောင်းရငွေ", unit: null },
  gross: { tab: "အကြမ်းအမြတ်", unit: null },
  profit: { tab: "အမြတ်", unit: null },
  orders: { tab: "အော်ဒါ", unit: "ခု" },
} as const;
type Measure = keyof typeof MEASURES;

/** Revenue / profit / orders over the range — one measure at a time, picked by tabs. */
export function MoneyTrend({ buckets, granularity, showProfit = true }: { buckets: Bucket[]; granularity: "day" | "week"; showProfit?: boolean }) {
  const m = useMoney();
  const [k, setK] = useState<Measure>("revenue");
  const net = buckets[0]?.gross !== undefined;
  const title = (t: Measure) => net && t === "profit" ? "အသားတင်အမြတ်" : net && t === "revenue" ? "အသားတင်ရောင်းရငွေ" : MEASURES[t].tab;
  const total = buckets.reduce((s, b) => s + (b[k] ?? 0), 0);
  const best = buckets.reduce<Bucket | null>((a, b) => (!a || (b[k] ?? 0) > (a[k] ?? 0) ? b : a), null);
  const empty = buckets.every(b => !b[k]);
  const isMoney = MEASURES[k].unit === null;
  const unit = MEASURES[k].unit ?? m.unit;
  const fmt = isMoney ? m.fmt : (n: number) => count.format(n);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="num text-[clamp(1.5rem,2.6vw,2rem)] font-bold leading-tight">
            {fmt(total)} <span className="text-[14px] font-semibold text-ink-dim">{unit}</span>
          </p>
          {best && !empty ? (
            <p className="mt-0.5 text-[12.5px] text-ink-dim">
              အများဆုံး <span className="num font-semibold text-pink-950">{label(best)}</span> · <span className="num">{fmt(best[k] ?? 0)}</span>
            </p>
          ) : null}
        </div>
        <div role="tablist" aria-label="ပြမယ့် တန်ဖိုး" className="grid w-full grid-cols-2 rounded-2xl bg-[#f6f4f5] p-1 sm:flex sm:w-auto sm:flex-wrap">
          {(Object.keys(MEASURES) as Measure[]).filter((t) => t === "gross" ? showProfit && net : showProfit || t !== "profit").map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={k === t}
              onClick={() => setK(t)}
              className={`min-h-11 rounded-xl px-1 text-[13px] leading-loose sm:px-3.5 sm:text-[13.5px] font-semibold transition-colors ${k === t ? "bg-white text-pink-950 shadow-sm ring-1 ring-black/[.06]" : "text-ink-dim hover:text-pink-950"}`}
            >
              {title(t)}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 h-56 sm:h-64 xl:h-72" role="img" aria-label={`${title(k)} စုစုပေါင်း ${fmt(total)} ${unit}၊ ${granularity === "week" ? "အပတ်" : "ရက်"}အလိုက်`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={buckets} margin={{ top: 10, right: 8, bottom: 0, left: -6 }}>
            <defs>
              <linearGradient id="trendFill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor={SERIES_SINGLE} stopOpacity={0.2} />
                <stop offset="1" stopColor={SERIES_SINGLE} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke={CHART_INK.grid} />
            <XAxis dataKey="from" tickFormatter={(d: string) => fmtYmd(d)} interval="preserveStartEnd" minTickGap={28} tickLine={false} axisLine={{ stroke: CHART_INK.axis }} tick={axisTick} />
            <YAxis tickFormatter={isMoney ? m.short : short} allowDecimals={false} domain={[0, empty ? 10 : "auto"]} width={46} tickLine={false} axisLine={false} tick={axisTick} />
            <Tooltip
              cursor={{ stroke: CHART_INK.axis, strokeWidth: 1 }}
              content={(p) => <Tip active={p.active} payload={p.payload} unit={unit} money={isMoney} title={p.payload?.[0] ? label(p.payload[0].payload as Bucket) : ""} />}
            />
            <Area
              type="monotone"
              dataKey={k}
              stroke={SERIES_SINGLE}
              strokeWidth={2}
              fill="url(#trendFill)"
              dot={buckets.length === 1 ? { r: 5, fill: SERIES_SINGLE, stroke: CHART_INK.surface, strokeWidth: 2 } : false}
              activeDot={{ r: 5, stroke: CHART_INK.surface, strokeWidth: 2, fill: SERIES_SINGLE }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <TableView
        caption={title(k)}
        head={[granularity === "week" ? "အပတ်" : "ရက်", unit]}
        rows={buckets.map((b) => [label(b), fmt(b[k] ?? 0)])}
      />
    </div>
  );
}

/** Orders by hour of day: small counts → columns, the busiest hour labelled. */
export function BusyHours({ hours }: { hours: { hour: number; orders: number }[] }) {
  const max = Math.max(0, ...hours.map((h) => h.orders));
  const peak = hours.find((h) => h.orders === max && max > 0);
  const name = (h: number) => (h === 12 ? "12pm" : h > 12 ? `${h - 12}pm` : `${h}am`);
  const data = hours.map((h) => ({ ...h, label: name(h.hour), top: h.orders === max && max > 0 ? h.orders : null }));
  return (
    <div>
      <p className="text-[13.5px] text-ink-dim">
        {peak ? (
          <>
            အလုပ်အများဆုံး <span className="num font-semibold text-pink-950">{name(peak.hour)}–{name(peak.hour + 1)}</span>
          </>
        ) : (
          "ဒီကာလ အော်ဒါ မရှိသေးပါ"
        )}
      </p>
      <div className="mt-3 h-44 sm:h-48" role="img" aria-label={peak ? `အော်ဒါ အများဆုံး ${name(peak.hour)} မှာ ${peak.orders} ခု` : "အော်ဒါ မရှိ"}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 18, right: 4, bottom: 0, left: 4 }} barCategoryGap="18%">
            <CartesianGrid vertical={false} stroke={CHART_INK.grid} />
            <XAxis dataKey="label" interval={2} tickLine={false} axisLine={{ stroke: CHART_INK.axis }} tick={axisTick} />
            <YAxis hide allowDecimals={false} domain={[0, Math.max(3, Math.ceil(max * 1.2))]} />
            <Tooltip cursor={{ fill: "rgba(232,31,99,.06)" }} content={(p) => <Tip active={p.active} payload={p.payload} unit="ခု" title={String((p.payload?.[0]?.payload as { label?: string } | undefined)?.label ?? "")} />} />
            <Bar dataKey="orders" fill={SERIES_SINGLE} maxBarSize={20} radius={[4, 4, 0, 0]} isAnimationActive={false}>
              <LabelList dataKey="top" position="top" offset={6} formatter={(v: unknown) => (v ? String(v) : "")} style={{ fill: CHART_INK.primary, fontSize: 12, fontWeight: 600 }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <TableView caption="နာရီအလိုက် အော်ဒါ" head={["နာရီ", "အော်ဒါ"]} rows={data.filter((d) => d.orders).map((d) => [d.label, String(d.orders)])} />
    </div>
  );
}

const METHOD_LABEL: Record<string, string> = { cash: "ငွေသား", kbzpay: "KBZPay", wavepay: "WavePay", ayapay: "AYA Pay", bank: "ဘဏ်လွှဲ" };

/**
 * Money in by payment method as a donut. AGENTS.md caps a donut at 3 slices
 * (3 categorical colours), so the two biggest methods keep their own slice and
 * the rest fold into "အခြား"; the legend still lists every method with its value.
 */
export function PaymentDonut({ data }: { data: { method: string; amount: number; n: number }[] }) {
  const m = useMoney();
  const total = data.reduce((s, d) => s + d.amount, 0);
  const pct = (v: number) => (total ? Math.round((v / total) * 100) : 0);
  const rows = [...data]
    .filter((d) => d.amount > 0)
    .sort((a, b) => b.amount - a.amount)
    .map((d) => ({ ...d, label: METHOD_LABEL[d.method] ?? d.method }));
  const own = rows.length <= 3 ? rows : rows.slice(0, 2);
  const rest = rows.length <= 3 ? [] : rows.slice(2);
  const slices = [
    ...own.map((r) => ({ key: r.method, label: r.label, amount: r.amount, n: r.n })),
    ...(rest.length ? [{ key: "other", label: "အခြား", amount: rest.reduce((s, r) => s + r.amount, 0), n: rest.reduce((s, r) => s + r.n, 0) }] : []),
  ].map((s, i) => ({ ...s, fill: CATEGORICAL[i] }));

  return (
    <div className="@container">
      {/* Side by side only when the card is wide enough for the labels; otherwise donut on top. */}
      <div className="flex flex-col items-center gap-5 @[520px]:flex-row">
        <div className="relative h-44 w-44 shrink-0" role="img" aria-label={`စုစုပေါင်း ${m.amt(total)} — ${rows.map((r) => `${r.label} ${pct(r.amount)}%`).join("၊ ")}`}>
          {total === 0 ? (
            <div className="absolute inset-2 rounded-full border-[18px] border-[#f4f1f2]" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Tooltip
                  content={(p) => {
                    const s = p.payload?.[0]?.payload as { label?: string; n?: number; amount?: number } | undefined;
                    return <Tip active={p.active} payload={p.payload} money title={s ? `${s.label} · ${s.n} ကြိမ် · ${pct(s.amount ?? 0)}%` : ""} />;
                  }}
                />
                <Pie data={slices} dataKey="amount" nameKey="label" innerRadius="64%" outerRadius="100%" paddingAngle={slices.length > 1 ? 2 : 0} cornerRadius={4} stroke={CHART_INK.surface} strokeWidth={2} startAngle={90} endAngle={-270} isAnimationActive={false}>
                  {slices.map((s) => (
                    <Cell key={s.key} fill={s.fill} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          )}
          <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
            <span>
              <span className="num block text-[22px] font-bold leading-none">{m.short(total)}</span>
              <span className="mt-1 block text-[12px] leading-[1.5] text-ink-dim">{m.unit}</span>
            </span>
          </div>
        </div>

        <ul className="w-full min-w-0 space-y-2">
          {slices.map((s) => (
            <li key={s.key}>
              <div className="flex items-center gap-2.5 text-[14px] leading-[1.6]">
                <span aria-hidden className="h-3 w-3 shrink-0 rounded-[4px]" style={{ background: s.fill }} />
                <span className="min-w-0 flex-1 whitespace-nowrap font-semibold">{s.label}</span>
                <span className="num whitespace-nowrap">{m.fmt(s.amount)}</span>
                <span className="num w-11 text-right text-[13px] font-semibold">{pct(s.amount)}%</span>
              </div>
              {s.key === "other" ? (
                <ul className="mt-1 space-y-1 border-l-2 border-black/[.06] pl-3 ml-1.5">
                  {rest.map((r) => (
                    <li key={r.method} className="flex items-center gap-2.5 text-[13px] leading-[1.6] text-ink-dim">
                      <span className="min-w-0 flex-1 whitespace-nowrap">{r.label}</span>
                      <span className="num whitespace-nowrap">{m.fmt(r.amount)}</span>
                      <span className="num w-11 text-right">{pct(r.amount)}%</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
          {total === 0 ? <li className="text-[14px] text-ink-dim">ဒီကာလမှာ ငွေ မဝင်သေးပါ</li> : null}
        </ul>
      </div>
      <TableView caption="ငွေပေးချေမှု အမျိုးအစား" head={["နည်းလမ်း", m.unit]} rows={rows.map((r) => [`${r.label} (${r.n})`, m.fmt(r.amount)])} />
    </div>
  );
}

export function MoneyBars({ rows, caption }: { rows: { label: string; amount: number }[]; caption: string }) {
  const m = useMoney();
  const maximum = Math.max(1, ...rows.map(r => r.amount));
  return (
    <div>
      {!rows.length && <p className="py-6 text-sm text-ink-dim">ဒီကာလမှာ စာရင်းမရှိသေးပါ။</p>}
      <div className="max-h-72 space-y-3 overflow-y-auto" role="group" aria-label={caption}>
        {rows.map(row => (
          <div key={row.label} aria-label={row.label + " " + m.amt(row.amount)}>
            <div className="flex flex-wrap justify-between gap-x-2 text-sm leading-loose [overflow-wrap:anywhere]">
              <span>{row.label}</span><strong className="num">{m.amt(row.amount)}</strong>
            </div>
            <ResponsiveContainer width="100%" height={18}>
              <BarChart layout="vertical" data={[row]} margin={{ top: 0, left: 0, bottom: 0, right: 0 }}>
                <XAxis type="number" domain={[0, maximum]} hide />
                <YAxis type="category" dataKey="label" hide />
                <Tooltip cursor={false}
                  content={p => <Tip active={p.active} payload={p.payload} title={row.label} money />} />
                <Bar dataKey="amount" barSize={12} radius={[0,4,4,0]} fill={SERIES_SINGLE} background={{ fill: CHART_INK.grid }} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ))}
      </div>
      {rows.length > 0 && <TableView caption={caption} head={["အမျိုးအစား", m.unit]} rows={rows.map(r => [r.label, m.fmt(r.amount)])} />}
    </div>
  );
}
