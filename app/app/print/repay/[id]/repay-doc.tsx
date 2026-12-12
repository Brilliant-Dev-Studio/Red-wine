import { money } from "@/lib/currency";
import type { RepayDoc } from "@/lib/statement-data";
import { EXACT, fmtDate, Foot, Row, ShopHead, when } from "../../_components/credit-bits";

/*
 * Credit repayment receipt (အကြွေးဆပ် ပြေစာ): who paid, how much, how, and
 * what they owed before and after. Same layout on 58/80mm rolls and A5; A5
 * just gets more room and signature lines.
 */

export function RepayDocument({ d, paper }: { d: RepayDoc; paper: "58" | "80" | "a5" }) {
  const m = money(d.info.currency);
  const narrow = paper === "58";
  const page = paper === "a5";
  const ref = d.id.slice(0, 8).toUpperCase();
  return (
    <div className="text-black" style={{ fontSize: page ? undefined : narrow ? 11 : 12.5, lineHeight: 1.6, ...EXACT }}>
      <ShopHead info={d.info} narrow={narrow} />

      <p className="my-2 bg-black py-0.5 text-center font-bold text-white" style={page ? { fontSize: "1.25em" } : undefined}>
        အကြွေးဆပ် ပြေစာ
      </p>

      <Row k="ရက်စွဲ" v={when(d.at)} />
      <Row k="နံပါတ်" v={`R-${ref}`} />
      {d.customer ? <Row k="ဖောက်သည်" v={d.customer.name} text /> : <Row k="ဖောက်သည်" v="ဖျက်ထားတဲ့ ဖောက်သည်" text />}
      {d.customer?.phone ? <Row k="ဖုန်း" v={d.customer.phone} /> : null}
      <Row k="ငွေပေးချေမှု" v={d.method} text />

      <div className="my-2 flex items-baseline justify-between gap-2 bg-black px-1.5 py-1 font-extrabold text-white" style={{ fontSize: page ? "1.5em" : narrow ? 14 : 17 }}>
        <span>ဆပ်ငွေ</span>
        <span className="num">{m.fmt(d.amount)}</span>
      </div>

      <div className="rounded-[1.5mm] border-[1.5px] border-black px-1.5 py-1">
        <Row k="ဆပ်ခင် အကြွေး" v={m.fmt(d.before)} />
        <Row k="ဆပ်ငွေ" v={`-${m.fmt(d.amount)}`} />
        <div className="mt-0.5 border-t border-dashed border-black pt-0.5" style={{ fontSize: page ? "1.15em" : narrow ? 12.5 : 14 }}>
          <Row k="ကျန် အကြွေး" v={m.fmt(d.after)} bold />
        </div>
      </div>
      {d.customer && d.after === 0 ? <p className="mt-1.5 text-center font-bold">✓ အကြွေး အကုန် ကျေပါပြီ</p> : null}

      {d.bills.length ? (
        <div className="mt-2">
          <p className="border-b-[1.5px] border-black font-bold">ချေလိုက်တဲ့ ပြေစာ</p>
          <ul className="divide-y divide-dashed divide-black/60">
            {d.bills.map((b, i) => (
              <li key={i} className="flex justify-between gap-2 py-0.5">
                <span className="num min-w-0">
                  {b.no ?? "ပြေစာ"} · {fmtDate(b.at)}
                </span>
                <span className="num shrink-0 whitespace-nowrap">{m.fmt(b.amount)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {page ? (
        <section className="mt-[10mm] flex break-inside-avoid justify-between gap-12 text-center">
          {["ငွေလက်ခံသူ", "ငွေပေးသူ"].map((t) => (
            <div key={t} className="w-[42mm]">
              <div className="h-[8mm] border-b border-black" />
              <p className="mt-1 text-[.9em]">{t}</p>
            </div>
          ))}
        </section>
      ) : null}

      <Foot info={d.info} narrow={narrow} />
    </div>
  );
}
