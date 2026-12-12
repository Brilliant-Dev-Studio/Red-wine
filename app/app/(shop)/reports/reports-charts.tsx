"use client";

import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { TableView, Tip } from "@/app/_components/charts/chart-bits";
import { useMoney } from "@/app/_components/money";
import { CHART_INK, SERIES_SINGLE } from "@/lib/chart-colors";

/* Revenue by category: word labels → horizontal bars, one measure, value at
   the tip. More than 7 categories fold into "အခြား". */

type Cat = { name: string; revenue: number; profit: number; qty: number; items: number };
const MAX = 7;
const count = new Intl.NumberFormat("en-US");

export function CategoryBars({ data }: { data: Cat[] }) {
  const m = useMoney();
  const total = data.reduce((s, d) => s + d.revenue, 0);
  if (!total)
    return (
      <div className="grid h-[220px] place-items-center rounded-2xl bg-[#faf8f9] text-[14px] text-ink-dim">ဒီကာလ အရောင်း မရှိသေးပါ</div>
    );
  const head = data.slice(0, MAX);
  const rest = data.slice(MAX);
  const rows = (
    rest.length
      ? [...head, rest.reduce((a, c) => ({ ...a, revenue: a.revenue + c.revenue, profit: a.profit + c.profit, qty: a.qty + c.qty, items: a.items + c.items }), { name: "အခြား", revenue: 0, profit: 0, qty: 0, items: 0 })]
      : head
  ).map((r) => ({ ...r, label: r.name.length > 14 ? `${r.name.slice(0, 13)}…` : r.name, tip: m.short(r.revenue) }));

  return (
    <div>
      <div
        style={{ height: Math.max(140, rows.length * 40 + 8) }}
        role="img"
        aria-label={`အမျိုးအစားအလိုက် ရောင်းရငွေ: ${rows.map((r) => `${r.name} ${m.amt(r.revenue)}`).join("၊ ")}`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 52, bottom: 0, left: 0 }} barCategoryGap="28%">
            <XAxis type="number" hide domain={[0, (mx: number) => Math.max(1, mx)]} />
            <YAxis
              type="category"
              dataKey="label"
              width={112}
              tickLine={false}
              axisLine={{ stroke: CHART_INK.axis }}
              tick={{ fill: CHART_INK.primary, fontSize: 13, fontWeight: 600 }}
            />
            <Tooltip
              cursor={{ fill: "rgba(28,4,16,.04)" }}
              content={(p) => {
                const r = p.payload?.[0]?.payload as (Cat & { label: string }) | undefined;
                const pct = r && total ? Math.round((r.revenue / total) * 100) : 0;
                return <Tip active={p.active} payload={p.payload} money title={r ? `${r.name} · ${pct}% · ${count.format(r.qty)} ခု` : ""} />;
              }}
            />
            <Bar dataKey="revenue" fill={SERIES_SINGLE} barSize={18} radius={[0, 4, 4, 0]} isAnimationActive={false}>
              <LabelList dataKey="tip" position="right" offset={8} style={{ fill: CHART_INK.primary, fontSize: 12.5, fontWeight: 600 }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <TableView caption="အမျိုးအစားအလိုက် ရောင်းရငွေ" head={["အမျိုးအစား", m.unit]} rows={rows.map((r) => [r.name, m.fmt(r.revenue)])} />
    </div>
  );
}
