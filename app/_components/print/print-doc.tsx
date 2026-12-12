import type { CSSProperties, ReactNode } from "react";
import type { PrintDoc } from "@/lib/print-data";
import { money } from "@/lib/currency";
import type { Paper } from "@/lib/shop-settings";

/*
 * Printable receipt / invoice. Pure markup: rendered on the print page and
 * sized in real millimetres so it matches the paper. Three designs
 * (doc.info.style): "grid" — boxed ledger table like a printed bill book,
 * "brand" — pink header and total bar for colour printers, "classic" — rules
 * only. Thermal printers print black only, so on rolls "brand" uses the boxed
 * look and hierarchy comes from size, weight and solid black bars.
 * Myanmar text keeps line-height ≥ 1.5 even on the 58mm roll.
 */

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { timeZone: "Asia/Yangon", day: "2-digit", month: "2-digit", year: "numeric" });
const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { timeZone: "Asia/Yangon", hour: "numeric", minute: "2-digit" });
const when = (iso: string) => `${fmtDate(iso)}  ${fmtTime(iso)}`;

/** Keep fills (header cells, black bars) when printing; browsers drop backgrounds by default. */
const EXACT: CSSProperties = { WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" };
const PINK = "#e81f63";
const PINK_SOFT = "#fdeef3";

/** Content width per paper (printable area, not the paper itself). */
export const PAPER_CSS: Record<Paper, { page: string; width: string; font: string }> = {
  "58": { page: "@page { margin: 0 }", width: "48mm", font: "11px" },
  "80": { page: "@page { margin: 0 }", width: "72mm", font: "12.5px" },
  a5: { page: "@page { size: A5; margin: 10mm }", width: "128mm", font: "11px" },
  a4: { page: "@page { size: A4; margin: 14mm }", width: "182mm", font: "12.5px" },
};

export function PrintDocument({ doc, paper, tendered }: { doc: PrintDoc; paper: Paper; tendered: number | null }) {
  if (paper === "58" || paper === "80") {
    const narrow = paper === "58";
    return doc.info.style === "classic" ? <Thermal doc={doc} narrow={narrow} tendered={tendered} /> : <ThermalBoxed doc={doc} narrow={narrow} tendered={tendered} />;
  }
  if (doc.info.style === "brand") return <InvoiceBrand doc={doc} paper={paper} />;
  if (doc.info.style === "classic") return <Invoice doc={doc} />;
  return <InvoiceGrid doc={doc} paper={paper} />;
}

/** Initial for the round shop mark (no logo upload yet). */
const initial = (name: string) => Array.from(name.trim())[0]?.toUpperCase() ?? "•";

/** Sale payments and later repayments, labelled. */
const payLabel = (p: PrintDoc["payments"][number]) => (p.repay ? `ပြန်ဆပ် (${p.label})` : `ပေးငွေ (${p.label})`);

/* ---------- thermal roll: boxed ---------- */

function ThermalBoxed({ doc, narrow, tendered }: { doc: PrintDoc; narrow: boolean; tendered: number | null }) {
  const m = money(doc.info.currency);
  const change = tendered !== null && tendered > doc.paidAtSale ? tendered - doc.paidAtSale : 0;
  return (
    <div className="text-black" style={{ fontSize: narrow ? 11 : 12.5, lineHeight: 1.55, ...EXACT }}>
      <div className="text-center">
        <p className="break-words font-extrabold leading-[1.5]" style={{ fontSize: narrow ? 16 : 20 }}>
          {doc.info.name}
        </p>
        {doc.info.tagline ? <p className="break-words font-semibold leading-[1.5]">{doc.info.tagline}</p> : null}
        {doc.info.address ? <p className="whitespace-pre-line break-words">{doc.info.address}</p> : null}
        {doc.info.phone ? <p className="num">☎ {doc.info.phone}</p> : null}
      </div>

      <p className="my-2 bg-black py-0.5 text-center font-bold text-white">{doc.pending ? "ငွေတောင်းခံလွှာ (မရှင်းရသေး)" : "ငွေရှင်းပြေစာ"}</p>

      <Row k="ပြေစာ" v={doc.no ?? "—"} />
      <Row k="ရက်စွဲ" v={when(doc.at)} />
      {doc.customer ? <Row k="ဝယ်သူ" v={doc.customer.name} text /> : null}
      {doc.customer?.phone ? <Row k="ဖုန်း" v={doc.customer.phone} /> : null}
      {doc.staff ? <Row k="ငွေကိုင်" v={doc.staff} text /> : null}
      {doc.ticketNo ? <Row k="Ticket" v={`#${doc.ticketNo}`} /> : null}

      {/* items */}
      <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-2 border-y-[1.5px] border-black py-0.5 font-bold">
        <span>ပစ္စည်း</span>
        <span className="text-center">အရေ</span>
        <span className="text-right">ပမာဏ</span>
      </div>
      <ul className="divide-y divide-dashed divide-black/60 border-b-[1.5px] border-black">
        {doc.lines.map((l, i) => (
          <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-start gap-x-2 py-1">
            <span className="min-w-0 break-words">
              <span className="font-semibold">{l.name}</span>
              <span className="num block" style={{ fontSize: narrow ? 9.5 : 10.5 }}>
                @ {m.fmt(l.price)}
                {l.staff ? ` · ${l.staff}` : ""}
              </span>
            </span>
            <span className="num text-center">
              {l.qty}
              {l.unit ? <span className="block" style={{ fontSize: narrow ? 9 : 10 }}>{l.unit}</span> : null}
            </span>
            <span className="num text-right font-semibold">{m.fmt(l.qty * l.price)}</span>
          </li>
        ))}
      </ul>

      <div className="mt-1.5 space-y-px">
        <Row k={`စုစုပေါင်း (${doc.qty} ခု)`} v={m.fmt(doc.subtotal)} />
        {doc.discount ? <Row k="လျှော့ဈေး" v={`-${m.fmt(doc.discount)}`} /> : null}
        {doc.extras.map((x, i) => (
          <Row key={i} k={x.label} v={`+${m.fmt(x.amount)}`} />
        ))}
      </div>
      <div className="my-1.5 flex items-baseline justify-between gap-2 bg-black px-1.5 py-1 font-extrabold text-white" style={{ fontSize: narrow ? 14 : 17 }}>
        <span>ကျသင့်ငွေ</span>
        <span className="num">{m.fmt(doc.total)}</span>
      </div>
      {doc.payments.map((p, i) => (
        <Row key={i} k={payLabel(p)} v={m.fmt(p.amount)} />
      ))}
      {tendered !== null && tendered > doc.paidAtSale ? <Row k="ယူငွေ" v={m.fmt(tendered)} /> : null}
      {change ? <Row k="ပြန်အမ်း" v={m.fmt(change)} bold /> : null}
      {doc.tip ? <Row k={`Tip${doc.tipStaff ? ` (${doc.tipStaff})` : ""}`} v={m.fmt(doc.tip)} /> : null}

      {doc.due || doc.prevDue ? (
        <div className="mt-1.5 rounded-[1.5mm] border-[1.5px] border-black px-1.5 py-1">
          {doc.prevDue ? <Row k="ယခင် အကြွေး" v={m.fmt(doc.prevDue)} /> : null}
          <Row k={doc.pending ? "ပေးရန်" : "ဒီပြေစာ အကြွေး"} v={m.fmt(doc.due)} />
          {doc.prevDue ? <Row k="စုစုပေါင်း အကြွေး" v={m.fmt(doc.prevDue + doc.due)} bold /> : null}
        </div>
      ) : null}

      {doc.note ? (
        <p className="mt-1.5 whitespace-pre-line break-words border-l-2 border-black pl-1.5">
          <span className="font-semibold">မှတ်ချက် — </span>
          {doc.note}
        </p>
      ) : null}

      <div className="mt-2 border-t-[1.5px] border-black pt-1.5 text-center">
        {doc.info.thanks ? (
          <p className="font-extrabold leading-[1.5]" style={{ fontSize: narrow ? 13 : 15 }}>
            ★ {doc.info.thanks} ★
          </p>
        ) : null}
        {doc.info.footer ? <p className="whitespace-pre-line break-words">{doc.info.footer}</p> : null}
        <p className="mt-1" style={{ fontSize: narrow ? 9 : 10 }}>
          Powered by EasyPOS
        </p>
      </div>
    </div>
  );
}

/* ---------- thermal roll: classic ---------- */

function Thermal({ doc, narrow, tendered }: { doc: PrintDoc; narrow: boolean; tendered: number | null }) {
  const m = money(doc.info.currency);
  const change = tendered !== null && tendered > doc.paidAtSale ? tendered - doc.paidAtSale : 0;
  return (
    <div className="text-black" style={{ fontSize: narrow ? 11 : 12.5, lineHeight: 1.55 }}>
      <div className="text-center">
        <p className="break-words font-bold leading-[1.5]" style={{ fontSize: narrow ? 15 : 18 }}>
          {doc.info.name}
        </p>
        {doc.info.tagline ? <p className="break-words">{doc.info.tagline}</p> : null}
        {doc.info.address ? <p className="whitespace-pre-line">{doc.info.address}</p> : null}
        {doc.info.phone ? <p className="num">{doc.info.phone}</p> : null}
      </div>
      <Rule />
      {doc.pending ? <p className="text-center font-bold">ငွေတောင်းခံလွှာ (မရှင်းရသေး)</p> : null}
      <Row k="ပြေစာ" v={doc.no ?? "—"} />
      <Row k="ရက်စွဲ" v={when(doc.at)} />
      {doc.customer ? <Row k="ဖောက်သည်" v={doc.customer.name} text /> : null}
      {doc.staff ? <Row k="ရောင်းသူ" v={doc.staff} text /> : null}
      {doc.ticketNo ? <Row k="Ticket" v={`#${doc.ticketNo}`} /> : null}
      <Rule />
      <ul className="space-y-1">
        {doc.lines.map((l, i) => (
          <li key={i}>
            <p className="break-words font-semibold">{l.name}</p>
            <p className="flex justify-between gap-2">
              <span className="num">
                {l.qty} {l.unit ?? ""} × {m.fmt(l.price)}
              </span>
              <span className="num font-semibold">{m.fmt(l.qty * l.price)}</span>
            </p>
            {l.staff ? <p>· {l.staff}</p> : null}
          </li>
        ))}
      </ul>
      <Rule />
      <Row k={`စုစုပေါင်း (${doc.qty} ခု)`} v={m.fmt(doc.subtotal)} />
      {doc.discount ? <Row k="လျှော့ဈေး" v={`-${m.fmt(doc.discount)}`} /> : null}
      {doc.extras.map((x, i) => (
        <Row key={i} k={x.label} v={`+${m.fmt(x.amount)}`} />
      ))}
      <div className="my-1.5 border-y-2 border-double border-black py-1">
        <div className="flex items-baseline justify-between gap-2 font-bold" style={{ fontSize: narrow ? 14 : 16 }}>
          <span>ကျသင့်ငွေ</span>
          <span className="num">{m.fmt(doc.total)}</span>
        </div>
      </div>
      {doc.payments.map((p, i) => (
        <Row key={i} k={payLabel(p)} v={m.fmt(p.amount)} />
      ))}
      {tendered !== null && tendered > doc.paidAtSale ? <Row k="ယူငွေ" v={m.fmt(tendered)} /> : null}
      {change ? <Row k="ပြန်အမ်း" v={m.fmt(change)} bold /> : null}
      {doc.tip ? <Row k={`Tip${doc.tipStaff ? ` (${doc.tipStaff})` : ""}`} v={m.fmt(doc.tip)} /> : null}
      {doc.due ? <Row k="ကျန်ငွေ (အကြွေး)" v={m.fmt(doc.due)} bold /> : null}
      {doc.prevDue ? <Row k="ယခင် အကြွေး" v={m.fmt(doc.prevDue)} /> : null}
      {doc.note ? (
        <>
          <Rule />
          <p className="whitespace-pre-line break-words">
            <span className="font-semibold">မှတ်ချက်: </span>
            {doc.note}
          </p>
        </>
      ) : null}
      <Rule />
      <div className="text-center">
        {doc.info.thanks ? (
          <p className="font-bold leading-[1.5]" style={{ fontSize: narrow ? 12.5 : 14 }}>
            {doc.info.thanks}
          </p>
        ) : null}
        {doc.info.footer ? <p className="whitespace-pre-line break-words">{doc.info.footer}</p> : null}
        <p className="mt-1" style={{ fontSize: narrow ? 9 : 10 }}>
          Powered by EasyPOS
        </p>
      </div>
    </div>
  );
}

const Rule = () => <div className="my-1.5 border-t border-dashed border-black" aria-hidden />;

function Row({ k, v, bold, text }: { k: string; v: string; bold?: boolean; text?: boolean }) {
  return (
    <div className={`flex justify-between gap-2 ${bold ? "font-bold" : ""}`}>
      <span className={`min-w-0 ${text ? "shrink-0" : ""}`}>{k}</span>
      <span className={`text-right ${text ? "min-w-0 break-words" : "num shrink-0 whitespace-nowrap"}`}>{v}</span>
    </div>
  );
}

/* ---------- A4 / A5: grid (bill-book look) ---------- */

/** Rows the ledger table always shows, so a short bill still looks like a filled-in bill book. */
const MIN_ROWS: Record<"a4" | "a5", number> = { a5: 8, a4: 14 };

function InvoiceGrid({ doc, paper }: { doc: PrintDoc; paper: "a4" | "a5" }) {
  const m = money(doc.info.currency);
  const blanks = Math.max(0, MIN_ROWS[paper] - doc.lines.length);
  const cell = "border border-[#6b6b6b] px-[1.5mm] py-[1mm]";
  const head = `${cell} bg-[#e4e4e7] font-bold text-center`;
  const totals: [string, string, boolean?][] = [
    [`စုစုပေါင်း (${doc.qty} ခု)`, m.fmt(doc.subtotal)],
    ...(doc.discount ? [["လျှော့ဈေး", `- ${m.fmt(doc.discount)}`] as [string, string]] : []),
    ...doc.extras.map((x) => [x.label, `+ ${m.fmt(x.amount)}`] as [string, string]),
    ["ကျသင့်ငွေ", m.fmt(doc.total), true],
    ["ပေးငွေ", m.fmt(doc.paidAtSale)],
    ...(doc.payments.some((p) => p.repay) ? [["ပြန်ဆပ်ပြီး", m.fmt(doc.payments.filter((p) => p.repay).reduce((t, p) => t + p.amount, 0))] as [string, string]] : []),
    ...(doc.customer ? [["ယခင် အကြွေး", m.fmt(doc.prevDue)] as [string, string], ["စုစုပေါင်း အကြွေး", m.fmt(doc.prevDue + doc.due), true] as [string, string, boolean]] : [["ကျန်ငွေ", m.fmt(doc.due), true] as [string, string, boolean]]),
  ];

  return (
    <div className="text-black" style={{ lineHeight: 1.6, ...EXACT }}>
      {/* shop */}
      <header className="text-center">
        <div className="flex items-center justify-center gap-[3mm]">
          <span className="grid h-[1.9em] w-[1.9em] shrink-0 place-items-center rounded-full border-2 border-black text-[1.5em] font-extrabold leading-none">{initial(doc.info.name)}</span>
          <p className="break-words text-[2em] font-extrabold leading-[1.5]">{doc.info.name}</p>
        </div>
        {doc.info.tagline ? <p className="mt-[.5mm] break-words text-[1.15em] font-bold">{doc.info.tagline}</p> : null}
        {doc.info.address ? <p className="whitespace-pre-line break-words">{doc.info.address}</p> : null}
        {doc.info.phone ? <p className="num">{doc.info.phone}</p> : null}
      </header>

      {/* buyer · bill */}
      <section className="mt-[4mm] flex items-end justify-between gap-6">
        <dl className="min-w-0 space-y-[.5mm]">
          <Pair2 k="အမည်" v={doc.customer?.name ?? "လမ်းသွား ဖောက်သည်"} />
          {doc.customer?.phone ? <Pair2 k="ဖုန်း" v={doc.customer.phone} num /> : null}
          {doc.customer?.address ? <Pair2 k="လိပ်စာ" v={doc.customer.address} /> : null}
        </dl>
        <dl className="shrink-0 space-y-[.5mm] text-right">
          <Pair2 k="ရက်စွဲ" v={when(doc.at)} num />
          <Pair2 k="ပြေစာ" v={doc.no ?? "—"} num />
          {doc.staff ? <Pair2 k="ငွေကိုင်" v={doc.staff} /> : null}
        </dl>
      </section>

      {/* items */}
      <table className="mt-[2.5mm] w-full border-collapse">
        <thead>
          <tr className="text-[.92em]">
            <th className={`${head} w-[2.6em]`}>စဉ်</th>
            <th className={head}>ပစ္စည်း အမည်</th>
            <th className={`${head} w-[5.5em]`}>အရေအတွက်</th>
            <th className={`${head} w-[6.5em]`}>နှုန်း</th>
            <th className={`${head} w-[7.5em]`}>သင့်ငွေ</th>
          </tr>
        </thead>
        <tbody>
          {doc.lines.map((l, i) => (
            <tr key={i} className="break-inside-avoid align-top">
              <td className={`${cell} num text-center`}>{i + 1}</td>
              <td className={`${cell} break-words`}>
                {l.name}
                {l.staff ? <span className="block text-[.85em]">{l.staff}</span> : null}
              </td>
              <td className={`${cell} num whitespace-nowrap text-center`}>
                {l.qty} {l.unit ?? ""}
              </td>
              <td className={`${cell} num whitespace-nowrap text-right`}>{m.fmt(l.price)}</td>
              <td className={`${cell} num whitespace-nowrap text-right font-semibold`}>{m.fmt(l.qty * l.price)}</td>
            </tr>
          ))}
          {Array.from({ length: blanks }, (_, i) => (
            <tr key={`b${i}`} aria-hidden>
              {Array.from({ length: 5 }, (_, j) => (
                <td key={j} className={cell}>
                  &nbsp;
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      {/* note · totals */}
      <section className="mt-[2.5mm] flex break-inside-avoid items-start justify-between gap-[4mm]">
        <div className="min-w-0 flex-1 pt-[1mm]">
          {doc.note ? (
            <p className="whitespace-pre-line break-words">
              <span className="font-bold">မှတ်ချက်။ </span>
              {doc.note}
            </p>
          ) : null}
          {doc.info.thanks ? <p className="mt-[2mm] text-[1.15em] font-bold">{doc.info.thanks}</p> : null}
        </div>
        <table className="w-[48%] min-w-[58mm] border-collapse">
          <tbody>
            {totals.map(([k, v, strong], i) => (
              <tr key={i} className={strong ? "font-extrabold" : ""}>
                <th className={`${cell} bg-[#e4e4e7] text-right font-semibold ${strong ? "font-extrabold" : ""}`}>{k}</th>
                <td className={`${cell} num w-[45%] whitespace-nowrap text-right ${strong ? "text-[1.1em]" : ""}`}>{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <Signatures dotted />
      <Footer doc={doc} />
    </div>
  );
}

function Pair2({ k, v, num }: { k: string; v: string; num?: boolean }) {
  return (
    <div className="flex gap-[1.5mm]">
      <dt className="shrink-0">{k} :</dt>
      <dd className={`min-w-0 break-words font-semibold ${num ? "num whitespace-nowrap" : ""}`}>{v}</dd>
    </div>
  );
}

/* ---------- A4 / A5: brand (colour) ---------- */

function InvoiceBrand({ doc, paper }: { doc: PrintDoc; paper: "a4" | "a5" }) {
  const m = money(doc.info.currency);
  const blanks = Math.max(0, MIN_ROWS[paper] - 3 - doc.lines.length);
  return (
    <div className="text-[#1d1a1b]" style={{ lineHeight: 1.6, ...EXACT }}>
      <div className="h-[2.2mm] rounded-full" style={{ background: PINK }} />
      <header className="mt-[4mm] flex items-start justify-between gap-6">
        <div className="flex min-w-0 items-start gap-[3mm]">
          <span className="grid h-[2.6em] w-[2.6em] shrink-0 place-items-center rounded-[2.5mm] text-[1.35em] font-extrabold leading-none text-white" style={{ background: PINK }}>
            {initial(doc.info.name)}
          </span>
          <div className="min-w-0">
            <p className="break-words text-[1.7em] font-extrabold leading-[1.5]">{doc.info.name}</p>
            {doc.info.tagline ? <p className="break-words font-semibold" style={{ color: PINK }}>{doc.info.tagline}</p> : null}
            {doc.info.address ? <p className="whitespace-pre-line break-words text-[.92em]">{doc.info.address}</p> : null}
            {doc.info.phone ? <p className="num text-[.92em]">☎ {doc.info.phone}</p> : null}
          </div>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[1.9em] font-extrabold leading-[1.3] tracking-[.06em]" style={{ color: PINK }}>
            INVOICE
          </p>
          <p className="font-semibold">ငွေတောင်းခံလွှာ</p>
          <p className="num mt-[1mm] text-[.92em]">{doc.no ?? "—"}</p>
          <p className="num text-[.92em]">{when(doc.at)}</p>
        </div>
      </header>

      <section className="mt-[4mm] grid grid-cols-2 gap-[4mm]">
        <div className="min-w-0 rounded-[2mm] px-[3mm] py-[2mm]" style={{ background: PINK_SOFT }}>
          <p className="text-[.82em] font-bold" style={{ color: PINK }}>
            ဝယ်သူ
          </p>
          <p className="break-words font-bold">{doc.customer?.name ?? "လမ်းသွား ဖောက်သည်"}</p>
          {doc.customer?.phone ? <p className="num">{doc.customer.phone}</p> : null}
          {doc.customer?.address ? <p className="whitespace-pre-line break-words text-[.92em]">{doc.customer.address}</p> : null}
        </div>
        <div className="min-w-0 rounded-[2mm] px-[3mm] py-[2mm] ring-1 ring-[#e7dde1]">
          <p className="text-[.82em] font-bold" style={{ color: PINK }}>
            ငွေချေမှု
          </p>
          {doc.payments.length ? (
            doc.payments.map((p, i) => (
              <p key={i} className="flex justify-between gap-2">
                <span>{p.repay ? `ပြန်ဆပ် · ${p.label}` : p.label}</span>
                <span className="num">{m.fmt(p.amount)}</span>
              </p>
            ))
          ) : (
            <p>အကြွေး</p>
          )}
          {doc.staff ? <p className="text-[.9em]">ငွေကိုင် · {doc.staff}</p> : null}
        </div>
      </section>

      <table className="mt-[4mm] w-full border-collapse">
        <thead>
          <tr className="text-[.92em] text-white" style={{ background: PINK }}>
            <th className="w-[2.6em] rounded-l-[1.5mm] px-[1.5mm] py-[1.2mm] text-center font-bold">#</th>
            <th className="px-[1.5mm] py-[1.2mm] text-left font-bold">ပစ္စည်း</th>
            <th className="w-[5.5em] px-[1.5mm] py-[1.2mm] text-center font-bold">အရေအတွက်</th>
            <th className="w-[6.5em] px-[1.5mm] py-[1.2mm] text-right font-bold">နှုန်း</th>
            <th className="w-[7.5em] rounded-r-[1.5mm] px-[1.5mm] py-[1.2mm] text-right font-bold">သင့်ငွေ</th>
          </tr>
        </thead>
        <tbody>
          {doc.lines.map((l, i) => (
            <tr key={i} className="break-inside-avoid border-b border-[#eadfe3] align-top" style={i % 2 ? { background: "#fcf7f9" } : undefined}>
              <td className="num px-[1.5mm] py-[1.2mm] text-center">{i + 1}</td>
              <td className="break-words px-[1.5mm] py-[1.2mm] font-semibold">
                {l.name}
                {l.staff ? <span className="block text-[.85em] font-normal">{l.staff}</span> : null}
              </td>
              <td className="num whitespace-nowrap px-[1.5mm] py-[1.2mm] text-center">
                {l.qty} {l.unit ?? ""}
              </td>
              <td className="num whitespace-nowrap px-[1.5mm] py-[1.2mm] text-right">{m.fmt(l.price)}</td>
              <td className="num whitespace-nowrap px-[1.5mm] py-[1.2mm] text-right font-bold">{m.fmt(l.qty * l.price)}</td>
            </tr>
          ))}
          {Array.from({ length: blanks }, (_, i) => (
            <tr key={`b${i}`} aria-hidden className="border-b border-[#f1e8eb]">
              <td colSpan={5} className="py-[1.2mm]">
                &nbsp;
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <section className="mt-[3mm] flex break-inside-avoid items-start justify-between gap-[5mm]">
        <div className="min-w-0 flex-1">
          {doc.note ? (
            <p className="whitespace-pre-line break-words rounded-[2mm] border-l-[1mm] px-[2.5mm] py-[1.5mm]" style={{ borderColor: PINK, background: PINK_SOFT }}>
              <span className="font-bold">မှတ်ချက် — </span>
              {doc.note}
            </p>
          ) : null}
        </div>
        <dl className="w-[48%] min-w-[58mm] space-y-[.6mm]">
          <Pair k={`စုစုပေါင်း (${doc.qty} ခု)`} v={m.fmt(doc.subtotal)} wide />
          {doc.discount ? <Pair k="လျှော့ဈေး" v={`- ${m.fmt(doc.discount)}`} wide /> : null}
          {doc.extras.map((x, i) => (
            <Pair key={i} k={x.label} v={`+ ${m.fmt(x.amount)}`} wide />
          ))}
          <div className="!mt-[1.5mm] flex items-baseline justify-between gap-4 rounded-[2mm] px-[3mm] py-[1.5mm] text-[1.2em] font-extrabold text-white" style={{ background: PINK }}>
            <span>ကျသင့်ငွေ</span>
            <span className="num">{m.amt(doc.total)}</span>
          </div>
          {doc.prevDue ? <Pair k="ယခင် အကြွေး" v={m.fmt(doc.prevDue)} wide /> : null}
          {doc.due || doc.prevDue ? <Pair k={doc.prevDue ? "စုစုပေါင်း အကြွေး" : "ကျန်ငွေ (အကြွေး)"} v={m.amt(doc.due + doc.prevDue)} wide bold /> : <Pair k="အခြေအနေ" v="ငွေ ချေပြီး ✓" wide bold />}
        </dl>
      </section>

      <Signatures />
      <footer className="mt-[6mm] break-inside-avoid text-center">
        {doc.info.thanks ? (
          <p className="text-[1.35em] font-extrabold" style={{ color: PINK }}>
            {doc.info.thanks}
          </p>
        ) : null}
        {doc.info.footer ? <p className="whitespace-pre-line text-[.92em]">{doc.info.footer}</p> : null}
        <div className="mx-auto mt-[2mm] h-[1.2mm] w-[30mm] rounded-full" style={{ background: PINK }} />
        <p className="mt-[1mm] text-[.75em]">Powered by EasyPOS</p>
      </footer>
    </div>
  );
}

/* ---------- A4 / A5: classic ---------- */

function Invoice({ doc }: { doc: PrintDoc }) {
  const m = money(doc.info.currency);
  return (
    <div className="text-black" style={{ lineHeight: 1.6 }}>
      <header className="flex items-start justify-between gap-6 border-b-2 border-black pb-3">
        <div className="min-w-0">
          <p className="break-words text-[1.6em] font-bold leading-[1.5]">{doc.info.name}</p>
          {doc.info.tagline ? <p className="break-words font-semibold">{doc.info.tagline}</p> : null}
          {doc.info.address ? <p className="whitespace-pre-line">{doc.info.address}</p> : null}
          {doc.info.phone ? <p className="num">ဖုန်း {doc.info.phone}</p> : null}
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[1.35em] font-bold leading-[1.5]">ငွေတောင်းခံလွှာ</p>
          <p className="text-[.85em] tracking-[.2em]">INVOICE</p>
        </div>
      </header>

      <section className="mt-3 grid grid-cols-2 gap-6">
        <div className="min-w-0">
          <p className="text-[.85em] font-semibold">ဝယ်သူ</p>
          {doc.customer ? (
            <>
              <p className="break-words font-bold">{doc.customer.name}</p>
              {doc.customer.phone ? <p className="num">{doc.customer.phone}</p> : null}
            </>
          ) : (
            <p>လမ်းသွား ဖောက်သည်</p>
          )}
        </div>
        <dl className="space-y-0.5 text-right">
          <Pair k="ပြေစာ နံပါတ်" v={doc.no ?? "—"} />
          <Pair k="ရက်စွဲ" v={when(doc.at)} />
          {doc.staff ? <Pair k="ရောင်းသူ" v={doc.staff} /> : null}
        </dl>
      </section>

      <table className="mt-4 w-full border-collapse text-left">
        <thead>
          <tr className="border-y border-black text-[.9em]">
            <Th className="w-[2.2em] text-right">#</Th>
            <Th>ပစ္စည်း</Th>
            <Th className="text-right">အရေအတွက်</Th>
            <Th className="text-right">ဈေးနှုန်း</Th>
            <Th className="text-right">ပမာဏ</Th>
          </tr>
        </thead>
        <tbody>
          {doc.lines.map((l, i) => (
            <tr key={i} className="break-inside-avoid border-b border-black/30 align-top">
              <Td className="num text-right">{i + 1}</Td>
              <Td className="break-words">
                {l.name}
                {l.staff ? <span className="block text-[.85em]">{l.staff}</span> : null}
              </Td>
              <Td className="num whitespace-nowrap text-right">
                {l.qty} {l.unit ?? ""}
              </Td>
              <Td className="num whitespace-nowrap text-right">{m.fmt(l.price)}</Td>
              <Td className="num whitespace-nowrap text-right font-semibold">{m.fmt(l.qty * l.price)}</Td>
            </tr>
          ))}
        </tbody>
      </table>

      <section className="mt-3 flex break-inside-avoid justify-end">
        <dl className="w-[55%] min-w-[60mm] space-y-0.5">
          <Pair k={`စုစုပေါင်း (${doc.qty} ခု)`} v={m.fmt(doc.subtotal)} wide />
          {doc.discount ? <Pair k="လျှော့ဈေး" v={`- ${m.fmt(doc.discount)}`} wide /> : null}
          {doc.extras.map((x, i) => (
            <Pair key={i} k={x.label} v={`+ ${m.fmt(x.amount)}`} wide />
          ))}
          <div className="flex justify-between gap-4 border-y-2 border-double border-black py-1 text-[1.2em] font-bold">
            <span>ကျသင့်ငွေ</span>
            <span className="num">{m.amt(doc.total)}</span>
          </div>
          {doc.payments.map((p, i) => (
            <Pair key={i} k={payLabel(p)} v={m.fmt(p.amount)} wide />
          ))}
          {doc.tip ? <Pair k="Tip" v={m.fmt(doc.tip)} wide /> : null}
          {doc.due ? <Pair k="ကျန်ငွေ (အကြွေး)" v={m.amt(doc.due)} wide bold /> : <Pair k="အခြေအနေ" v="ငွေ ချေပြီး" wide bold />}
          {doc.prevDue ? <Pair k="ယခင် အကြွေး" v={m.amt(doc.prevDue)} wide /> : null}
        </dl>
      </section>

      {doc.note ? (
        <p className="mt-3 whitespace-pre-line break-words">
          <span className="font-semibold">မှတ်ချက်: </span>
          {doc.note}
        </p>
      ) : null}

      <Signatures />
      <Footer doc={doc} rule />
    </div>
  );
}

function Signatures({ dotted }: { dotted?: boolean }) {
  return (
    <section className="mt-[10mm] flex break-inside-avoid justify-between gap-12 text-center">
      {["ငွေကိုင် လက်မှတ်", "ဝယ်သူ လက်မှတ်"].map((t) => (
        <div key={t} className="w-[42mm]">
          <div className={`h-[8mm] border-b border-black ${dotted ? "border-dotted border-b-2" : ""}`} />
          <p className="mt-1 text-[.9em]">{t}</p>
        </div>
      ))}
    </section>
  );
}

function Footer({ doc, rule }: { doc: PrintDoc; rule?: boolean }) {
  return (
    <footer className={`mt-[6mm] break-inside-avoid text-center ${rule ? "border-t border-black pt-2" : ""}`}>
      {rule && doc.info.thanks ? <p className="font-bold">{doc.info.thanks}</p> : null}
      {doc.info.footer ? <p className="whitespace-pre-line text-[.92em] italic">{doc.info.footer}</p> : null}
      <p className="mt-1 text-[.75em]">Powered by EasyPOS</p>
    </footer>
  );
}

const Th = ({ children, className = "" }: { children: ReactNode; className?: string }) => <th className={`px-1.5 py-1.5 font-semibold ${className}`}>{children}</th>;
const Td = ({ children, className = "" }: { children: ReactNode; className?: string }) => <td className={`px-1.5 py-1.5 ${className}`}>{children}</td>;

function Pair({ k, v, wide, bold }: { k: string; v: string; wide?: boolean; bold?: boolean }) {
  return (
    <div className={`flex gap-4 ${wide ? "justify-between" : "justify-end"} ${bold ? "font-bold" : ""}`}>
      <dt>{k}</dt>
      <dd className="num whitespace-nowrap">{v}</dd>
    </div>
  );
}
