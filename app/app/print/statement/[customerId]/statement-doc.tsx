import { money } from "@/lib/currency";
import type { Statement, StatementRow } from "@/lib/statement-data";
import { EXACT, fmtDate, Foot, Row, ShopHead, when, ymd } from "../../_components/credit-bits";

/*
 * Customer statement (ဖောက်သည် စာရင်းရှင်းတမ်း): opening balance, every
 * sale and repayment in the period with a running balance, closing balance.
 * A4/A5 get a ledger table; the 80mm roll a stacked list.
 */

const what = (r: StatementRow) => (r.kind === "sale" ? `ပြေစာ ${r.no ?? ""}`.trim() : `ပြန်ဆပ် (${r.method})`);

export function StatementDoc({ s, paper }: { s: Statement; paper: "80" | "a5" | "a4" }) {
  return paper === "80" ? <StatementRoll s={s} /> : <StatementPage s={s} />;
}

/* ---------- 80mm roll ---------- */

function StatementRoll({ s }: { s: Statement }) {
  const m = money(s.info.currency);
  return (
    <div className="text-black" style={{ fontSize: 12.5, lineHeight: 1.55, ...EXACT }}>
      <ShopHead info={s.info} />
      <p className="my-2 bg-black py-0.5 text-center font-bold text-white">စာရင်းရှင်းတမ်း</p>
      <Row k="ဖောက်သည်" v={s.customer.name} text />
      {s.customer.phone ? <Row k="ဖုန်း" v={s.customer.phone} /> : null}
      <Row k="ကာလ" v={`${ymd(s.from)} – ${ymd(s.to)}`} />
      <Row k="ထုတ်သည့်နေ့" v={when(s.printedAt)} />

      <div className="mt-2 border-y-[1.5px] border-black py-0.5">
        <Row k="ယခင် လက်ကျန်" v={m.fmt(s.opening)} bold />
      </div>
      {s.rows.length ? (
        <ul className="divide-y divide-dashed divide-black/60 border-b-[1.5px] border-black">
          {s.rows.map((r) => (
            <li key={`${r.kind}${r.id}`} className="py-1">
              <p className="flex justify-between gap-2">
                <span className="num">{fmtDate(r.at)}</span>
                <span className="min-w-0 break-words text-right font-semibold">{what(r)}</span>
              </p>
              {r.kind === "sale" ? (
                <>
                  <Row k="ကျသင့်ငွေ" v={m.fmt(r.total)} />
                  {r.paid ? <Row k="ပေးငွေ" v={m.fmt(r.paid)} /> : null}
                  <Row k="အကြွေး" v={`+${m.fmt(r.owed)}`} />
                </>
              ) : (
                <Row k="ဆပ်ငွေ" v={`-${m.fmt(r.amount)}`} />
              )}
              <Row k="လက်ကျန်" v={m.fmt(r.balance)} bold />
            </li>
          ))}
        </ul>
      ) : (
        <p className="border-b-[1.5px] border-black py-2 text-center">ဒီကာလမှာ အရောင်း / ငွေဆပ် မရှိပါ</p>
      )}

      <div className="mt-1.5 space-y-px">
        <Row k="အကြွေးယူ" v={`+${m.fmt(s.credit)}`} />
        <Row k="ပြန်ဆပ်" v={`-${m.fmt(s.repaid)}`} />
      </div>
      <div className="my-1.5 flex items-baseline justify-between gap-2 bg-black px-1.5 py-1 font-extrabold text-white" style={{ fontSize: 16 }}>
        <span>ကျန် အကြွေး</span>
        <span className="num">{m.fmt(s.closing)}</span>
      </div>
      <Foot info={s.info} />
    </div>
  );
}

/* ---------- A4 / A5 ---------- */

function StatementPage({ s }: { s: Statement }) {
  const m = money(s.info.currency);
  const cell = "border border-[#6b6b6b] px-[1.5mm] py-[1mm]";
  const head = `${cell} bg-[#e4e4e7] font-bold text-center`;
  const moneyCell = `${cell} num whitespace-nowrap text-right`;
  return (
    <div className="text-black" style={{ lineHeight: 1.6, ...EXACT }}>
      <header className="flex items-start justify-between gap-6 border-b-2 border-black pb-[3mm]">
        <ShopHead info={s.info} page />
        <div className="shrink-0 text-right">
          <p className="text-[1.35em] font-extrabold leading-[1.5]">စာရင်းရှင်းတမ်း</p>
          <p className="text-[.85em] tracking-[.2em]">STATEMENT</p>
        </div>
      </header>

      <section className="mt-[3mm] flex items-end justify-between gap-6">
        <dl className="min-w-0 space-y-[.5mm]">
          <Pair k="ဖောက်သည်" v={s.customer.name} />
          {s.customer.phone ? <Pair k="ဖုန်း" v={s.customer.phone} num /> : null}
          {s.customer.address ? <Pair k="လိပ်စာ" v={s.customer.address} /> : null}
        </dl>
        <dl className="shrink-0 space-y-[.5mm] text-right">
          <Pair k="ကာလ" v={`${ymd(s.from)} – ${ymd(s.to)}`} num />
          <Pair k="ထုတ်သည့်နေ့" v={when(s.printedAt)} num />
        </dl>
      </section>

      {/* summary */}
      <section className="mt-[3mm] grid grid-cols-4 border border-[#6b6b6b] text-center">
        {(
          [
            ["ယခင် လက်ကျန်", m.fmt(s.opening)],
            ["အကြွေးယူ", `+${m.fmt(s.credit)}`],
            ["ပြန်ဆပ်", `-${m.fmt(s.repaid)}`],
            ["ကျန် အကြွေး", m.fmt(s.closing)],
          ] as const
        ).map(([k, v], i) => (
          <div key={k} className={`px-[1.5mm] py-[1.5mm] ${i ? "border-l border-[#6b6b6b]" : ""} ${i === 3 ? "bg-[#e4e4e7]" : ""}`}>
            <p className="text-[.88em]">{k}</p>
            <p className={`num font-bold ${i === 3 ? "text-[1.2em] font-extrabold" : ""}`}>{v}</p>
          </div>
        ))}
      </section>

      <table className="mt-[3mm] w-full border-collapse">
        <thead>
          <tr className="text-[.92em]">
            <th className={`${head} w-[6.2em]`}>ရက်စွဲ</th>
            <th className={head}>အကြောင်းအရာ</th>
            <th className={`${head} w-[6.5em]`}>အကြွေးယူ</th>
            <th className={`${head} w-[6.5em]`}>ပြန်ဆပ်</th>
            <th className={`${head} w-[7em]`}>လက်ကျန်</th>
          </tr>
        </thead>
        <tbody>
          <tr className="break-inside-avoid">
            <td className={`${cell} num text-center`}>{ymd(s.from)}</td>
            <td className={`${cell} font-semibold`}>ယခင် လက်ကျန်</td>
            <td className={cell} />
            <td className={cell} />
            <td className={`${moneyCell} font-semibold`}>{m.fmt(s.opening)}</td>
          </tr>
          {s.rows.map((r) => (
            <tr key={`${r.kind}${r.id}`} className="break-inside-avoid align-top">
              <td className={`${cell} num whitespace-nowrap text-center`}>{fmtDate(r.at)}</td>
              <td className={`${cell} break-words`}>
                <span className="font-semibold">{what(r)}</span>
                {r.kind === "sale" ? (
                  <span className="num block text-[.85em]">
                    ကျသင့်ငွေ {m.fmt(r.total)}
                    {r.paid ? ` · ပေးငွေ ${m.fmt(r.paid)}` : ""}
                  </span>
                ) : null}
              </td>
              <td className={moneyCell}>{r.kind === "sale" && r.owed ? m.fmt(r.owed) : ""}</td>
              <td className={moneyCell}>{r.kind === "repay" ? m.fmt(r.amount) : ""}</td>
              <td className={`${moneyCell} font-semibold`}>{m.fmt(r.balance)}</td>
            </tr>
          ))}
          {s.rows.length === 0 ? (
            <tr>
              <td colSpan={5} className={`${cell} py-[3mm] text-center`}>
                ဒီကာလမှာ အရောင်း / ငွေဆပ် မရှိပါ
              </td>
            </tr>
          ) : null}
          <tr className="break-inside-avoid font-extrabold">
            <td colSpan={2} className={`${cell} bg-[#e4e4e7] text-right`}>
              ကျန် အကြွေး ({ymd(s.to)})
            </td>
            <td className={`${moneyCell} bg-[#e4e4e7]`}>{m.fmt(s.credit)}</td>
            <td className={`${moneyCell} bg-[#e4e4e7]`}>{m.fmt(s.repaid)}</td>
            <td className={`${moneyCell} bg-[#e4e4e7] text-[1.1em]`}>{m.fmt(s.closing)}</td>
          </tr>
        </tbody>
      </table>

      <p className="mt-[2mm] text-[.88em]">ဒီကာလ ဝယ်ယူမှု စုစုပေါင်း {m.amt(s.bought)}။ ငွေပမာဏ အားလုံး {m.unit} ဖြင့်။</p>

      <section className="mt-[10mm] flex break-inside-avoid justify-between gap-12 text-center">
        {["ဆိုင် လက်မှတ်", "ဖောက်သည် လက်မှတ်"].map((t) => (
          <div key={t} className="w-[42mm]">
            <div className="h-[8mm] border-b border-black" />
            <p className="mt-1 text-[.9em]">{t}</p>
          </div>
        ))}
      </section>
      <Foot info={s.info} />
    </div>
  );
}

function Pair({ k, v, num }: { k: string; v: string; num?: boolean }) {
  return (
    <div className="flex gap-[1.5mm]">
      <dt className="shrink-0">{k} :</dt>
      <dd className={`min-w-0 break-words font-semibold ${num ? "num whitespace-nowrap" : "whitespace-pre-line"}`}>{v}</dd>
    </div>
  );
}
