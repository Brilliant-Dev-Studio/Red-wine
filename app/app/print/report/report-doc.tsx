import type { CSSProperties, ReactNode } from "react";
import { methodLabel } from "@/app/_components/payment-method";
import { money } from "@/lib/currency";
import { fmtYmd } from "@/lib/date-range";
import type { WebReports as Reports } from "@/lib/web-reports";
import type { ShopTotals } from "@/lib/reports-data";
import type { ReceiptInfo } from "@/lib/shop-settings";

/*
 * The reports page as an A4 document for Print / "Save as PDF": headline
 * numbers, the profit & loss lines, money in by method, then the full daily
 * ledger and the item, category and customer rankings. Table heads repeat on
 * every printed page. Black on white with grey bands so it photocopies.
 */

const EXACT: CSSProperties = { WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" };
const fmtN = (n: number) => new Intl.NumberFormat("en-US").format(n);
const fmtAt = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Yangon", day: "2-digit", month: "2-digit", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const ITEM_ROWS = 40;
const CUSTOMER_ROWS = 20;

export type ReportMeta = { info: ReceiptInfo; period: string; from: string; to: string; printedAt: string; printedBy: string; showCost: boolean; branches?: ShopTotals[]; operations?: { purchases: number; paid: number; balance: number; difference: number; incoming: number; outgoing: number; net: number } };

const cell = "border border-[#8a8a8a] px-[2mm] py-[.8mm]";
const th = `${cell} bg-[#e4e4e7] font-bold`;

export function ReportDocument({ data, meta }: { data: Reports; meta: ReportMeta }) {
  const m = money(meta.info.currency);
  const s = data.summary;
  const p = data.previous;
  const c = meta.showCost;
  const takings = data.payments.reduce((t, x) => t + x.amount, 0);
  const activeDays = data.days.filter((d) => d.orders);

  const delta = (a: number, b: number) => {
    if (!b) return null;
    const d = Math.round(((a - b) / Math.abs(b)) * 100);
    return `${d >= 0 ? "▲" : "▼"} ${Math.abs(d)}%`;
  };
  const kpis: [string, string, string | null][] = [
    ["အသားတင်ရောင်းရငွေ", m.fmt(s.revenue), delta(s.revenue, p.revenue)],
    c ? ["အသားတင်အမြတ်", m.fmt(s.profit), s.margin === null ? null : `Net Margin ${s.margin}%`] : ["ငွေ ရပြီး", m.fmt(s.revenue - s.due), null],
    ["အော်ဒါ", fmtN(s.orders), delta(s.orders, p.orders)],
    ["အကြွေး ပေးထား", m.fmt(s.due), null],
  ];

  return (
    <div className="text-black" style={{ lineHeight: 1.6, ...EXACT }}>
      <header className="flex items-start justify-between gap-6 border-b-2 border-black pb-[3mm]">
        <div className="min-w-0">
          <p className="break-words text-[1.7em] font-extrabold leading-[1.5]">{meta.info.name}</p>
          {meta.info.address ? <p className="whitespace-pre-line break-words">{meta.info.address}</p> : null}
          {meta.info.phone ? <p className="num">ဖုန်း {meta.info.phone}</p> : null}
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[1.45em] font-extrabold leading-[1.5]">အရောင်း အစီရင်ခံစာ</p>
          <p className="text-[.85em] tracking-[.2em]">SALES REPORT</p>
        </div>
      </header>

      <dl className="mt-[3mm] grid grid-cols-2 gap-x-[8mm] gap-y-[.5mm]">
        {[
          ["ကာလ", `${fmtYmd(meta.from, true)} – ${fmtYmd(meta.to, true)} (${meta.period})`],
          ["ငွေ", m.unit],
          ["ထုတ်ချိန်", fmtAt(meta.printedAt)],
          ["ထုတ်သူ", meta.printedBy],
        ].map(([k, v]) => (
          <div key={k} className="flex gap-[2mm]">
            <dt className="shrink-0">{k} :</dt>
            <dd className="num min-w-0 break-words font-semibold">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-[4mm] grid grid-cols-4 gap-[3mm]">
        {kpis.map(([k, v, note]) => (
          <div key={k} className="rounded-[2mm] border-[1.5px] border-black px-[3mm] py-[2mm]">
            <p className="text-[.9em]">{k}</p>
            <p className="num text-[1.45em] font-extrabold leading-[1.4]">{v}</p>
            {note ? <p className="num text-[.82em]">{note}</p> : null}
          </div>
        ))}
      </div>
      <p className="mt-[1mm] text-[.8em]">▲ ▼ — အရင် ကာလ (ရက် အရေအတွက် တူ) နဲ့ ယှဉ်ထားတာ</p>

      <div className="mt-[4mm] grid grid-cols-2 items-start gap-[5mm]">
        <Table title={c ? "အရှုံးအမြတ် ရှင်းတမ်း" : "ရောင်းရငွေ ရှင်းတမ်း"}>
          <Kv k="ပစ္စည်း တန်ဖိုး" v={m.fmt(s.gross)} />
          <Kv k="လျှော့စျေး" v={s.discount ? `-${m.fmt(s.discount)}` : m.fmt(0)} />
          <Kv k="အပို ကြေး (ပို့ခ စသည်)" v={`+${m.fmt(s.extras)}`} />
          <Kv k="ပြန်အမ်းငွေ" v={m.fmt(-s.refunds)} />
          <Kv k="လဲလှယ်ရငွေ" v={m.fmt(s.extra)} />
          <Kv k="အသားတင်ရောင်းရငွေ" v={m.fmt(s.revenue)} total />
          {c && <>
            <Kv k="ပြန်လဲပြီး ဝယ်ရင်း" v={m.fmt(s.grossProfit - s.revenue)} />
            <Kv k="အကြမ်းအမြတ်" v={m.fmt(s.grossProfit)} total />
            <Kv k="ဆိုင်အသုံးစရိတ်" v={m.fmt(-s.expenses)} />
            <Kv k="အသားတင်အမြတ်" v={m.fmt(s.profit)} total />
          </>}
          <Kv k="ငွေ ရပြီး" v={m.fmt(s.revenue - s.due)} />
          <Kv k="အကြွေး ပေးထား" v={m.fmt(s.due)} />
          {s.tip ? <Kv k="Tip (ဝန်ထမ်းအတွက်)" v={m.fmt(s.tip)} /> : null}
        </Table>

        <Table title="ငွေဝင် — ငွေပေးနည်းအလိုက်">
          {data.payments.map((x) => (
            <Kv key={x.method} k={`${methodLabel(x.method)}${x.repay ? ` (ပြန်ဆပ် ${m.fmt(x.repay)})` : ""}`} v={m.fmt(x.amount)} />
          ))}
          <Kv k="အရောင်းနှင့် အကြွေးရငွေ" v={m.fmt(takings)} total />
          {meta.operations && <>
            <Kv k="ကုန်ဝယ်ယူမှု" v={m.fmt(meta.operations.purchases)} />
            <Kv k="Supplier ပေးချေငွေ" v={m.fmt(meta.operations.paid)} />
            <Kv k="Supplier ပေးရန်ကျန်" v={m.fmt(meta.operations.balance)} />
            <Kv k="Shift ငွေပို / လို" v={m.fmt(meta.operations.difference)} />
            <Kv k="ငွေဝင်" v={m.fmt(meta.operations.incoming)} />
            <Kv k="ငွေထွက်" v={m.fmt(meta.operations.outgoing)} />
            <Kv k="အသားတင်ငွေစီးဆင်းမှု" v={m.fmt(meta.operations.net)} total />
          </>}
        </Table>
      </div>

      {/* owner with branches: every shop side by side */}
      {meta.branches?.length ? (
        <Section title={`ဆိုင်ခွဲ အသားတင်စာရင်း (${fmtN(meta.branches.length)} ဆိုင်)`}>
          <Grid
            head={["ဆိုင်", "", "အော်ဒါ", "ရောင်းရငွေ", ...(c ? ["အမြတ်"] : []), "အကြွေး ပေး", "ကျန်အကြွေး"]}
            left={[0, 1]}
            rows={meta.branches.map((b) => [b.name, b.main ? "ပင်မ" : "ဆိုင်ခွဲ", fmtN(b.orders), m.fmt(b.revenue), ...(c ? [m.fmt(b.profit)] : []), m.fmt(b.due), m.fmt(b.owing)])}
            foot={[
              "စုစုပေါင်း",
              "",
              fmtN(meta.branches.reduce((t, b) => t + b.orders, 0)),
              m.fmt(meta.branches.reduce((t, b) => t + b.revenue, 0)),
              ...(c ? [m.fmt(meta.branches.reduce((t, b) => t + b.profit, 0))] : []),
              m.fmt(meta.branches.reduce((t, b) => t + b.due, 0)),
              m.fmt(meta.branches.reduce((t, b) => t + b.owing, 0)),
            ]}
          />
          <p className="mt-[1mm] text-[.85em]">ဒီ စာရွက်ရဲ့ ကျန်တဲ့ အပိုင်းတွေက {meta.info.name} တစ်ဆိုင်တည်းအတွက်ပါ။</p>
        </Section>
      ) : null}

      {/* daily ledger */}
      <Section title={`နေ့စဉ် အသားတင်စာရင်း (ရောင်းခဲ့တဲ့ ${fmtN(activeDays.length)} ရက် / ${fmtN(data.days.length)} ရက်)`}>
        <Grid
          head={["ရက်", "အော်ဒါ", "ရောင်းရငွေ", "လျှော့စျေး", "အပိုကုန်ကျစရိတ်", ...(c ? ["အသုံးစရိတ်", "အမြတ်"] : []), "အကြွေး"]}
          rows={data.days.map((d) => [
            fmtYmd(d.day, true),
            fmtN(d.orders),
            m.fmt(d.revenue),
            m.fmt(d.discount),
            m.fmt(d.extras),
            ...(c ? [m.fmt(d.expenses), m.fmt(d.profit)] : []),
            m.fmt(d.due),
          ])}
          dim={data.days.map((d) => !d.orders && !d.refunds && !d.extra && !d.expenses && !d.profit)}
          foot={["စုစုပေါင်း", fmtN(s.orders), m.fmt(s.revenue), m.fmt(s.discount), m.fmt(s.extras), ...(c ? [m.fmt(s.expenses), m.fmt(s.profit)] : []), m.fmt(s.due)]}
        />
      </Section>

      <p className="mt-[4mm]">အောက်ပါ အမျိုးအစား၊ ပစ္စည်းနှင့် ဖောက်သည်စာရင်းများသည် မူရင်းဘောင်ချာအလိုက် ဖြစ်သည်။</p>
      <Section title={`ပစ္စည်း အလိုက် (${fmtN(data.items.length)} မျိုး)`}>
        {data.items.length ? (
          <Grid
            head={["#", "အမည်", "အမျိုးအစား", "အရေအတွက်", "ရောင်းရငွေ", ...(c ? ["အမြတ်", "Margin"] : [])]}
            left={[1, 2]}
            rows={data.items.slice(0, ITEM_ROWS).map((it, i) => [
              String(i + 1),
              it.name,
              it.category,
              fmtN(it.qty),
              m.fmt(it.revenue),
              ...(c ? [m.fmt(it.profit), `${pct(it.profit, it.revenue)}%`] : []),
            ])}
          />
        ) : (
          <Nothing />
        )}
        {data.items.length > ITEM_ROWS ? <More n={data.items.length - ITEM_ROWS} /> : null}
      </Section>

      {/* categories */}
      {data.categories.length ? (
        <Section title="အမျိုးအစား အလိုက်">
          <Grid
            head={["အမျိုးအစား", "ပစ္စည်း မျိုး", "အရေအတွက်", "ရောင်းရငွေ", "ဝေစု", ...(c ? ["အမြတ်"] : [])]}
            left={[0]}
            rows={data.categories.map((x) => [x.name, fmtN(x.items), fmtN(x.qty), m.fmt(x.revenue), `${pct(x.revenue, data.categories.reduce((t, y) => t + y.revenue, 0))}%`, ...(c ? [m.fmt(x.profit)] : [])])}
          />
        </Section>
      ) : null}

      {/* customers */}
      <Section title={`ဖောက်သည် အလိုက် (အမည်ရှိ ${fmtN(data.customers.length)} ဦး)`}>
        {data.customers.length || data.walkIn.orders ? (
          <Grid
            head={["#", "အမည်", "ဖုန်း", "အော်ဒါ", "ဝယ်ငွေ", "အကြွေး"]}
            left={[1, 2]}
            rows={[
              ...data.customers.slice(0, CUSTOMER_ROWS).map((x, i) => [String(i + 1), x.name, x.phone ?? "—", fmtN(x.orders), m.fmt(x.amount), m.fmt(x.due)]),
              ...(data.walkIn.orders ? [["", "အမည်မဲ့ ဖောက်သည် (walk-in)", "", fmtN(data.walkIn.orders), m.fmt(data.walkIn.amount), ""]] : []),
            ]}
          />
        ) : (
          <Nothing />
        )}
        {data.customers.length > CUSTOMER_ROWS ? <More n={data.customers.length - CUSTOMER_ROWS} /> : null}
      </Section>

      <section className="mt-[12mm] flex break-inside-avoid justify-between gap-12 text-center">
        {["ပြင်ဆင်သူ လက်မှတ်", "စစ်ဆေးသူ လက်မှတ်"].map((t) => (
          <div key={t} className="w-[50mm]">
            <div className="h-[8mm] border-b-2 border-dotted border-black" />
            <p className="mt-1 text-[.9em]">{t}</p>
          </div>
        ))}
      </section>
      <p className="mt-[6mm] text-center text-[.75em]">Powered by EasyPOS</p>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-[6mm]">
      <h2 className="mb-[1.5mm] break-after-avoid border-b-[1.5px] border-black pb-[.5mm] text-[1.1em] font-bold">{title}</h2>
      {children}
    </section>
  );
}

function Table({ title, children }: { title: string; children: ReactNode }) {
  return (
    <table className="w-full break-inside-avoid border-collapse">
      <thead>
        <tr>
          <th colSpan={2} className={`${th} text-left`}>
            {title}
          </th>
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}

function Kv({ k, v, total }: { k: string; v: string; total?: boolean }) {
  return (
    <tr className={total ? "bg-[#f1f1f3] font-extrabold" : ""}>
      <td className={`${cell} break-words`}>{k}</td>
      <td className={`${cell} num w-[34%] whitespace-nowrap text-right`}>{v}</td>
    </tr>
  );
}

/** A ledger table. Numbers right-aligned unless their column is in `left`. */
function Grid({ head, rows, foot, left = [0], dim }: { head: string[]; rows: string[][]; foot?: string[]; left?: number[]; dim?: boolean[] }) {
  const align = (i: number) => (left.includes(i) ? "text-left break-words" : "num whitespace-nowrap text-right");
  return (
    <table className="w-full border-collapse text-[.92em]">
      <thead>
        <tr>
          {head.map((h, i) => (
            <th key={i} className={`${th} ${left.includes(i) ? "text-left" : "text-right"}`}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, ri) => (
          <tr key={ri} className={`break-inside-avoid ${dim?.[ri] ? "text-[#71717a]" : ""}`}>
            {r.map((v, i) => (
              <td key={i} className={`${cell} ${align(i)}`}>
                {v}
              </td>
            ))}
          </tr>
        ))}
        {/* In the body, not a <tfoot>: browsers repeat a tfoot on every printed page. */}
        {foot ? (
          <tr className="break-inside-avoid bg-[#e4e4e7] font-extrabold">
            {foot.map((v, i) => (
              <td key={i} className={`${cell} ${align(i)}`}>
                {v}
              </td>
            ))}
          </tr>
        ) : null}
      </tbody>
    </table>
  );
}

function More({ n }: { n: number }) {
  return <p className="mt-[1mm] text-[.85em]">ကျန် {fmtN(n)} ခု — အပြည့်အစုံကို Excel ဖိုင်မှာ ကြည့်ပါ။</p>;
}

function Nothing() {
  return <p className="py-[2mm] text-[.95em]">ဒီကာလမှာ မရှိပါ။</p>;
}
