"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CATEGORICAL, CHART_INK, SERIES_SINGLE } from "@/lib/chart-colors";
import { fmtYmd } from "@/lib/date-range";
import { fmtMMK } from "@/lib/pricing";
import { axisTick, TableView, Tip } from "@/app/_components/charts/chart-bits";

/* Charts follow "Charts" in AGENTS.md: fixed colour order, thin marks,
   recessive grid, text in ink (never the series colour), a tooltip on every
   chart and a table view under each. */

type Bucket = { key: string; from: string; to: string; count: number; total: number };
type Slice = { label: string; count: number };

const bucketLabel = (b: Bucket) => (b.from === b.to ? fmtYmd(b.from) : `${fmtYmd(b.from)} – ${fmtYmd(b.to)}`);



/** New shops per day or per week: columns (counts are small and sparse). */
export function NewShopsColumns({
  buckets,
  granularity,
  unit = "ဆိုင်",
  caption = "ဆိုင်အသစ်",
}: {
  buckets: Bucket[];
  granularity: "day" | "week";
  unit?: string;
  caption?: string;
}) {
  const max = Math.max(1, ...buckets.map((b) => b.count));
  const total = buckets.reduce((s, b) => s + b.count, 0);
  return (
    <div>
      <div className="h-56 sm:h-64" role="img" aria-label={`ဒီကာလ ${caption} ${total} ${unit}၊ ${granularity === "week" ? "အပတ်" : "ရက်"}အလိုက်`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={buckets} margin={{ top: 16, right: 8, bottom: 0, left: -14 }} barCategoryGap="24%">
            <CartesianGrid vertical={false} stroke={CHART_INK.grid} />
            <XAxis dataKey="from" tickFormatter={(d: string) => fmtYmd(d)} interval="preserveStartEnd" minTickGap={24} tickLine={false} axisLine={{ stroke: CHART_INK.axis }} tick={axisTick} />
            <YAxis allowDecimals={false} domain={[0, Math.max(3, Math.ceil(max * 1.25))]} width={40} tickLine={false} axisLine={false} tick={axisTick} />
            <Tooltip
              cursor={{ fill: "rgba(232,31,99,.06)" }}
              content={(p) => <Tip active={p.active} payload={p.payload} unit={unit} title={p.payload?.[0] ? bucketLabel(p.payload[0].payload as Bucket) : ""} />}
            />
            <Bar dataKey="count" fill={SERIES_SINGLE} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false}>
              {buckets.length <= 14 ? (
                <LabelList dataKey="count" position="top" offset={6} formatter={(v: unknown) => (v ? String(v) : "")} style={{ fill: CHART_INK.primary, fontSize: 12, fontWeight: 600 }} />
              ) : null}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <TableView
        caption={caption}
        head={[granularity === "week" ? "အပတ်" : "ရက်", unit]}
        rows={buckets.filter((b) => b.count).map((b) => [bucketLabel(b), String(b.count)])}
      />
    </div>
  );
}

/** Total shops on the platform over the range: a continuous total → area. */
export function GrowthArea({ buckets }: { buckets: Bucket[] }) {
  const first = buckets[0]?.total ?? 0;
  const last = buckets.at(-1)?.total ?? 0;
  const min = Math.min(...buckets.map((b) => b.total));
  return (
    <div>
      <div className="h-48 sm:h-56" role="img" aria-label={`ဆိုင်စုစုပေါင်း ${first} ကနေ ${last} ဆိုင်ထိ`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={buckets} margin={{ top: 16, right: 28, bottom: 0, left: -14 }}>
            <defs>
              <linearGradient id="growthFill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor={SERIES_SINGLE} stopOpacity={0.18} />
                <stop offset="1" stopColor={SERIES_SINGLE} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke={CHART_INK.grid} />
            <XAxis dataKey="to" tickFormatter={(d: string) => fmtYmd(d)} interval="preserveStartEnd" minTickGap={24} tickLine={false} axisLine={{ stroke: CHART_INK.axis }} tick={axisTick} />
            <YAxis allowDecimals={false} domain={[Math.max(0, min - 2), "auto"]} width={40} tickLine={false} axisLine={false} tick={axisTick} />
            <Tooltip
              cursor={{ stroke: CHART_INK.axis, strokeWidth: 1 }}
              content={(p) => (
                <Tip active={p.active} payload={p.payload} unit="ဆိုင်" title={p.payload?.[0] ? `${fmtYmd((p.payload[0].payload as Bucket).to, true)} အထိ` : ""} />
              )}
            />
            <Area
              type="monotone"
              dataKey="total"
              stroke={SERIES_SINGLE}
              strokeWidth={2}
              fill="url(#growthFill)"
              dot={false}
              activeDot={{ r: 5, stroke: CHART_INK.surface, strokeWidth: 2, fill: SERIES_SINGLE }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <TableView caption="ဆိုင်စုစုပေါင်း" head={["အထိ", "ဆိုင်"]} rows={buckets.map((b) => [fmtYmd(b.to), String(b.total)])} />
    </div>
  );
}

/** Monthly revenue by kind of shop (active main shops vs branches): horizontal bars, value at the tip. */
export function MrrBars({ data }: { data: { label: string; mrr: number; shops: number }[] }) {
  const rows = data.map((d, i) => ({ ...d, fill: CATEGORICAL[i] }));
  return (
    <div>
      <div className="h-44" role="img" aria-label={rows.map((r) => `${r.label} ${fmtMMK(r.mrr)} ကျပ်`).join("၊ ")}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 80, bottom: 4, left: 0 }} barCategoryGap="28%">
            <XAxis type="number" hide domain={[0, (m: number) => Math.max(1, m)]} />
            <YAxis type="category" dataKey="label" width={74} tickLine={false} axisLine={{ stroke: CHART_INK.axis }} tick={{ fill: CHART_INK.primary, fontSize: 13, fontWeight: 600 }} />
            <Tooltip
              cursor={{ fill: "rgba(28,4,16,.04)" }}
              content={(p) => {
                const row = p.payload?.[0]?.payload as { label?: string; shops?: number } | undefined;
                return <Tip active={p.active} payload={p.payload} unit="ကျပ် / လ" title={row ? `${row.label} · ဆိုင် ${row.shops}` : ""} />;
              }}
            />
            <Bar dataKey="mrr" barSize={22} radius={[0, 4, 4, 0]} isAnimationActive={false}>
              {rows.map((r) => (
                <Cell key={r.label} fill={r.fill} />
              ))}
              <LabelList dataKey="mrr" position="right" offset={8} formatter={(v: unknown) => fmtMMK(Number(v))} style={{ fill: CHART_INK.primary, fontSize: 13, fontWeight: 600 }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <TableView caption="လစဉ်ဝင်ငွေ" head={["ဆိုင်", "ကျပ် / လ"]} rows={rows.map((r) => [`${r.label} (${r.shops} ဆိုင်)`, fmtMMK(r.mrr)])} />
    </div>
  );
}

/** Part-to-whole across the three business types. */
export function TypeDonut({ data }: { data: Slice[] }) {
  const total = data.reduce((s, d) => s + d.count, 0);
  const slices = data.map((d, i) => ({ ...d, fill: CATEGORICAL[i] }));
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row lg:flex-col">
      <div className="relative h-40 w-40 shrink-0" role="img" aria-label={slices.map((s) => `${s.label} ${s.count}`).join("၊ ")}>
        {total === 0 ? (
          <div className="absolute inset-2 rounded-full border-[16px] border-[#f4f1f2]" />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Tooltip
                content={(p) => (
                  <Tip active={p.active} payload={p.payload} unit="ဆိုင်" title={String((p.payload?.[0]?.payload as { label?: string } | undefined)?.label ?? "")} />
                )}
              />
              <Pie data={slices} dataKey="count" nameKey="label" innerRadius="64%" outerRadius="100%" paddingAngle={2} cornerRadius={4} stroke={CHART_INK.surface} strokeWidth={2} isAnimationActive={false}>
                {slices.map((s) => (
                  <Cell key={s.label} fill={s.fill} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        )}
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <span>
            <span className="num block text-[24px] font-bold leading-none">{total}</span>
            <span className="text-[12px] text-ink-dim">ဆိုင်</span>
          </span>
        </div>
      </div>
      <ul className="w-full space-y-2.5">
        {slices.map((s) => (
          <li key={s.label} className="flex items-center gap-2.5 text-[14px]">
            <span className="h-3 w-3 shrink-0 rounded-[4px]" style={{ background: s.fill }} />
            <span className="flex-1">{s.label}</span>
            <span className="num font-semibold">{s.count}</span>
            <span className="num w-11 text-right text-[12.5px] text-ink-dim">{total ? Math.round((s.count / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
