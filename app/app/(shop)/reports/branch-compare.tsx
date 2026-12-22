import { MethodMark, methodLabel } from "@/app/_components/payment-method";
import { Card } from "@/app/_components/ui/card";
import { CHART_INK, SERIES_SINGLE } from "@/lib/chart-colors";
import type { Money } from "@/lib/currency";
import type { ShopTotals } from "@/lib/reports-data";

/*
 * Owner only, with 2+ shops: every shop for the range side by side. Sales as
 * horizontal bars (shop names are words) with the value at the end, then each
 * shop's profit, credit (given this period and still unpaid today) and money
 * in by payment method. The rest of the page is the current shop only.
 */
export function BranchCompare({ rows, m, current, period }: { rows: ShopTotals[]; m: Money; current: string; period: string }) {
  const top = Math.max(1, ...rows.map((r) => r.revenue));
  const sum = (f: (r: ShopTotals) => number) => rows.reduce((t, r) => t + f(r), 0);
  const total = sum((r) => r.revenue);
  const label = `ဆိုင် ${rows.length} ဆိုင် အသားတင်ရောင်းရငွေ: ${rows.map((r) => `${r.name} ${m.amt(r.revenue)}`).join("၊ ")}`;
  const methods = rows[0]?.methods.map((x) => x.method) ?? [];

  return (
    <Card title="ဆိုင်ခွဲ အားလုံး" icon="store" hint={`${period} · စုစုပေါင်း ${m.amt(total)}`}>
      {/* totals across every shop */}
      <dl className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Total k="အသားတင်ရောင်းရငွေ" v={m.fmt(total)} />
        <Total k="အသားတင်အမြတ်" v={m.fmt(sum((r) => r.profit))} />
        <Total k="ဒီကာလ အကြွေး ပေး" v={m.fmt(sum((r) => r.due))} />
        <Total k="ကျန်နေတဲ့ အကြွေး (ယနေ့)" v={m.fmt(sum((r) => r.owing))} tone="text-violet-700" />
      </dl>

      <ul aria-label={label} className="mt-4 space-y-3">
        {rows.map((r) => {
          const inMoney = r.methods.reduce((t, x) => t + x.amount, 0);
          return (
            <li key={r.id} className={`rounded-2xl p-3 ring-1 sm:p-4 ${r.id === current ? "bg-pink-50/50 ring-pink-100" : "ring-black/[.05]"}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                <p className="min-w-0 truncate text-[15px] font-semibold leading-normal" style={{ color: CHART_INK.primary }}>
                  {r.name}
                  <span className="ml-2 whitespace-nowrap text-[12px] font-semibold" style={{ color: CHART_INK.secondary }}>
                    {r.main ? "ပင်မ" : "ဆိုင်ခွဲ"}
                    {r.id === current ? " · ဒီဆိုင်" : ""}
                  </span>
                </p>
                <p className="num text-[12.5px] leading-normal" style={{ color: CHART_INK.secondary }}>
                  အော်ဒါ {new Intl.NumberFormat("en-US").format(r.orders)} · {total ? Math.round((r.revenue / total) * 100) : 0}%
                </p>
              </div>
              <div className="mt-1.5 flex items-center gap-3">
                <div className="h-4 min-w-0 flex-1 rounded-full" style={{ background: CHART_INK.grid }}>
                  <div className="h-4 rounded-full" style={{ width: `${(Math.max(0, r.revenue) / top) * 100}%`, minWidth: r.revenue > 0 ? 6 : 0, background: SERIES_SINGLE }} />
                </div>
                <span className="num w-[7.5rem] shrink-0 text-right text-[14px] font-bold sm:w-[9.5rem]" style={{ color: CHART_INK.primary }}>
                  {m.fmt(r.revenue)} <span className="text-[12px] font-semibold" style={{ color: CHART_INK.secondary }}>{m.unit}</span>
                </span>
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Small k="အသားတင်အမြတ်" v={m.fmt(r.profit)} sub={r.revenue > 0 ? `Margin ${Math.round((r.profit / r.revenue) * 100)}%` : undefined} />
                <Small k="လျှော့စျေး" v={m.fmt(r.discount)} />
                <Small k="ဒီကာလ အကြွေး ပေး" v={m.fmt(r.due)} />
                <Small k="ကျန်နေတဲ့ အကြွေး" v={m.fmt(r.owing)} sub={r.owingCustomers ? `ဖောက်သည် ${r.owingCustomers} ယောက်` : "မရှိ"} tone={r.owing ? "text-violet-700" : undefined} />
              </dl>

              <div className="mt-3">
                <p className="text-[12px] font-semibold leading-normal text-ink-dim">
                  ငွေဝင် <span className="num">{m.fmt(inMoney)}</span> (အကြွေး ပြန်ဆပ်ငွေ ပါ)
                </p>
                <ul className="mt-1.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2 xl:grid-cols-5">
                  {r.methods.map((x) => (
                    <li key={x.method} className={`flex items-center gap-2 rounded-xl bg-[#faf8f9] px-2.5 py-1.5 text-[13px] ${x.amount ? "" : "opacity-50"}`}>
                      <MethodMark id={x.method} size={22} />
                      <span className="min-w-0 flex-1 truncate">{methodLabel(x.method)}</span>
                      <span className="num font-semibold">{m.fmt(x.amount)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          );
        })}
      </ul>

      {/* table view of the same numbers */}
      <details className="mt-4 rounded-2xl ring-1 ring-black/[.06]">
        <summary className="flex min-h-11 cursor-pointer items-center px-4 text-[14px] font-semibold">ဇယားနဲ့ ကြည့်မယ်</summary>
        <div className="overflow-x-auto border-t border-black/[.06]">
          <table className="w-full min-w-[640px] text-[13px]">
            <thead>
              <tr className="text-left text-ink-dim">
                <th className="px-3 py-2 font-semibold">ဆိုင်</th>
                <th className="px-3 py-2 text-right font-semibold">အော်ဒါ</th>
                <th className="px-3 py-2 text-right font-semibold">အသားတင်ရောင်းရငွေ</th>
                <th className="px-3 py-2 text-right font-semibold">အသားတင်အမြတ်</th>
                <th className="px-3 py-2 text-right font-semibold">ကျန်အကြွေး</th>
                {methods.map((x) => (
                  <th key={x} className="whitespace-nowrap px-3 py-2 text-right font-semibold">
                    {methodLabel(x)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="num">
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-black/[.05]">
                  <td className="px-3 py-2 font-semibold">{r.name}</td>
                  <td className="px-3 py-2 text-right">{r.orders}</td>
                  <td className="px-3 py-2 text-right">{m.fmt(r.revenue)}</td>
                  <td className="px-3 py-2 text-right">{m.fmt(r.profit)}</td>
                  <td className="px-3 py-2 text-right">{m.fmt(r.owing)}</td>
                  {r.methods.map((x) => (
                    <td key={x.method} className="px-3 py-2 text-right">
                      {m.fmt(x.amount)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <p className="mt-3 text-[12.5px] leading-normal text-ink-dim">အောက်က အသေးစိတ်တွေက ဒီဆိုင် တစ်ဆိုင်တည်းအတွက်ပါ။ တခြားဆိုင် ကြည့်ချင်ရင် အပေါ်က ဆိုင်ပြောင်းပါ။</p>
    </Card>
  );
}

function Total({ k, v, tone }: { k: string; v: string; tone?: string }) {
  return (
    <div className="rounded-2xl bg-[#faf8f9] px-3 py-2.5">
      <dt className="text-[12px] leading-normal text-ink-dim">{k}</dt>
      <dd className={`num text-[17px] font-bold leading-normal ${tone ?? ""}`}>{v}</dd>
    </div>
  );
}

function Small({ k, v, sub, tone }: { k: string; v: string; sub?: string; tone?: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-[#faf8f9] px-2.5 py-1.5">
      <dt className="truncate text-[11.5px] leading-normal text-ink-dim">{k}</dt>
      <dd className={`num text-[14px] font-bold leading-normal ${tone ?? ""}`}>{v}</dd>
      {sub ? <dd className="truncate text-[11px] leading-normal text-ink-dim">{sub}</dd> : null}
    </div>
  );
}
