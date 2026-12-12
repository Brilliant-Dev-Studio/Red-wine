"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { axisTick, TableView, Tip } from "@/app/_components/charts/chart-bits";
import { CHART_INK, SERIES_SINGLE } from "@/lib/chart-colors";
import { fmtYmd } from "@/lib/date-range";
import { useMoney } from "@/app/_components/money";

type Bucket = { from: string; to: string; qty: number; revenue: number };
const label = (b: Bucket) => (b.from === b.to ? fmtYmd(b.from) : `${fmtYmd(b.from)} – ${fmtYmd(b.to)}`);

/** Units sold per day / week: small, sparse counts → columns (AGENTS.md "Charts"). */
export function SoldColumns({ buckets, unit, granularity }: { buckets: Bucket[]; unit: string; granularity: "day" | "week" }) {
  const m = useMoney();
  const total = buckets.reduce((t, b) => t + b.qty, 0);
  const max = Math.max(0, ...buckets.map((b) => b.qty));
  return (
    <div>
      {total === 0 ? (
        <div className="grid h-52 place-items-center rounded-2xl bg-[#faf8f9] text-[14px] text-ink-dim sm:h-60">ဒီကာလ မရောင်းရသေးပါ</div>
      ) : (
        <div className="h-52 sm:h-60" role="img" aria-label={`ဒီကာလ ${total} ${unit} ရောင်းရ၊ ${granularity === "week" ? "အပတ်" : "ရက်"}အလိုက်`}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={buckets} margin={{ top: 12, right: 4, bottom: 0, left: -18 }} barCategoryGap="22%">
              <CartesianGrid vertical={false} stroke={CHART_INK.grid} />
              <XAxis dataKey="from" tickFormatter={(d: string) => fmtYmd(d)} interval="preserveStartEnd" minTickGap={28} tickLine={false} axisLine={{ stroke: CHART_INK.axis }} tick={axisTick} />
              <YAxis allowDecimals={false} domain={[0, Math.max(3, Math.ceil(max * 1.2))]} width={40} tickLine={false} axisLine={false} tick={axisTick} />
              <Tooltip
                cursor={{ fill: "rgba(232,31,99,.06)" }}
                content={(p) => {
                  const b = p.payload?.[0]?.payload as Bucket | undefined;
                  return <Tip active={p.active} payload={p.payload} unit={unit} title={b ? `${label(b)} · ${m.amt(b.revenue)}` : ""} />;
                }}
              />
              <Bar dataKey="qty" fill={SERIES_SINGLE} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      <TableView caption="ရောင်းရ အရေအတွက်" head={[granularity === "week" ? "အပတ်" : "ရက်", unit]} rows={buckets.filter((b) => b.qty).map((b) => [label(b), `${b.qty} · ${m.amt(b.revenue)}`])} />
    </div>
  );
}
