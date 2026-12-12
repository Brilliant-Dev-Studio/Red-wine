"use client";

import { CHART_INK, SERIES_SINGLE } from "@/lib/chart-colors";
import { useMoney } from "@/app/_components/money";

const count = new Intl.NumberFormat("en-US");

/* Shared chart pieces: tooltip card, "ဇယားနဲ့ ကြည့်မယ်" table view, axis ticks. */

export type TipEntry = { value?: unknown; color?: string; payload?: unknown };
/**
 * Tooltip card. `money` formats the value in the shop's currency (and the unit
 * defaults to its unit word); otherwise the value is a plain count.
 */
export function Tip({ active, payload, title, unit, money }: { active?: boolean; payload?: readonly TipEntry[]; title?: string; unit?: string; money?: boolean }) {
  const m = useMoney();
  if (!active || !payload?.length) return null;
  const p = payload[0];
  const fill = (p.payload as { fill?: string })?.fill ?? p.color ?? SERIES_SINGLE;
  return (
    <div className="rounded-xl bg-white px-3 py-2 text-[13px] shadow-[0_10px_30px_-10px_rgba(28,4,16,.35)] ring-1 ring-black/[.06]">
      {title ? <p className="text-ink-dim">{title}</p> : null}
      <p className="mt-0.5 flex items-center gap-2 font-semibold" style={{ color: CHART_INK.primary }}>
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: fill }} />
        <span className="num">{typeof p.value === "number" ? (money ? m.fmt(p.value) : count.format(p.value)) : String(p.value)}</span> {unit ?? (money ? m.unit : "")}
      </p>
    </div>
  );
}

export function TableView({ caption, head, rows }: { caption: string; head: [string, string]; rows: [string, string][] }) {
  return (
    <details className="group mt-3 text-[13px]">
      <summary className="inline-flex h-11 cursor-pointer list-none items-center gap-1.5 rounded-full px-3 font-semibold text-ink-dim hover:bg-[#f4f1f2] [&::-webkit-details-marker]:hidden">
        <svg viewBox="0 0 24 24" className="h-4 w-4 transition-transform group-open:rotate-90" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <path d="M9 6l6 6-6 6" />
        </svg>
        ဇယားနဲ့ ကြည့်မယ်
      </summary>
      <table className="mt-2 w-full">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="text-left text-[12px] text-ink-dim">
            <th className="py-1 font-semibold">{head[0]}</th>
            <th className="py-1 text-right font-semibold">{head[1]}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-black/[.05]">
          {rows.map(([k, v]) => (
            <tr key={k}>
              <td className="py-1.5 text-ink-dim">{k}</td>
              <td className="num py-1.5 text-right font-semibold">{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

export const axisTick = { fill: CHART_INK.secondary, fontSize: 12 };
