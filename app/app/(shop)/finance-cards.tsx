import { methodLabel, MethodMark } from "@/app/_components/payment-method";
import { Card } from "@/app/_components/ui/card";
import type { Money } from "@/lib/currency";
import type { ledger } from "@/lib/dashboard-finance";
import type { OperationReport } from "@/lib/operations-report";
import { MoneyBars } from "./dashboard-charts";

export function FinanceCards({ d, ops, period, m }: {
  d: ReturnType<typeof ledger> & { drawerReceipts: number }; ops: OperationReport; period: string; m: Money;
}) {
  if (!ops.owner) return null;
  const { total } = ops;
  return <>
        <Card title="ဆိုင်အသုံးစရိတ်" icon="receipt" hint={m.amt(total.expenses)}>
          <MoneyBars caption="အမျိုးအစားအလိုက် အသုံးစရိတ်" rows={d.categories} />
        </Card>
        <Card title="ငွေဝင် / ငွေထွက်" icon="money-bag" hint={period}>
          <MoneyBars caption="ငွေဝင် / ငွေထွက်" rows={[{ label: "ငွေဝင်", amount: d.flow.incoming }, { label: "ငွေထွက်", amount: d.flow.outgoing }]} />
          <div className="mt-3 rounded-2xl bg-pink-50 p-4 text-sm leading-loose">
            <p>အသားတင်ငွေစီးဆင်းမှု</p>
            <strong className="num text-xl">{m.amt(d.flow.net)}</strong>
            <p>ငွေအံဆွဲ အပြောင်းအလဲ {m.amt(d.drawerReceipts + total.cash)}</p>
          </div>
        </Card>
        <Card title="နည်းလမ်းအလိုက် အသားတင်ငွေ" hint={period} className="min-w-0">
          <dl className="divide-y divide-black/5">
            {d.methods.map(p => (
              <div key={p.method} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm leading-loose">
                <dt className="flex items-center gap-2"><MethodMark id={p.method} size={26} />{methodLabel(p.method)}</dt>
                <dd className="num font-semibold">{m.amt(p.net)}</dd>
              </div>
            ))}
          </dl>
        </Card>
  </>;
}

export function ShiftCard({ ops, period, m }: { ops: OperationReport; period: string; m: Money }) {
  const { owner, shifts } = ops;
  return <>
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
  </>;
}
