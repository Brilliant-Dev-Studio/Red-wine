import type { CSSProperties } from "react";
import { methodLabel } from "@/app/_components/payment-method";
import { fmtYmd } from "@/lib/date-range";
import { money, type Money } from "@/lib/currency";
import type { ReceiptInfo } from "@/lib/shop-settings";
import type { ZReport } from "@/lib/z-report-data";

/*
 * Printable daily close. Built as a list of sections so the thermal roll
 * (black bars, one column) and the A4 sheet (boxed tables, two columns) say
 * exactly the same thing. Myanmar text keeps line-height ≥ 1.5.
 */

const EXACT: CSSProperties = { WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" };
const fmtAt = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Yangon", day: "2-digit", month: "2-digit", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });
const weekday = (ymd: string) => new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" }).format(new Date(`${ymd}T00:00:00Z`));

/** Counts (orders, items) — not money, so never decimals. */
const fmtN = (n: number) => new Intl.NumberFormat("en-US").format(n);

type Line = { k: string; v: string; bold?: boolean; sub?: boolean };
type Section = { id: string; title: string; lines: Line[]; total?: { k: string; v: string } };

function sections(z: ZReport, m: Money): Section[] {
  const out: Section[] = [];
  out.push({
    id: "sales",
    title: "အရောင်း",
    lines: [
      { k: "အော်ဒါ", v: `${fmtN(z.orders)} ခု` },
      { k: "ရောင်းခဲ့တဲ့ ပစ္စည်း", v: `${fmtN(z.items)} ခု` },
      { k: "စုစုပေါင်း (လျှော့ဈေး မနှုတ်ခင်)", v: m.fmt(z.gross) },
      { k: "လျှော့ဈေး", v: z.discount ? `-${m.fmt(z.discount)}` : m.fmt(0) },
      ...(z.extrasByLabel.length ? z.extrasByLabel.map((x) => ({ k: x.label, v: `+${m.fmt(x.amount)}`, sub: true })) : [{ k: "အပိုကုန်ကျစရိတ် (ပို့ခ စသည်)", v: m.fmt(0) }]),
    ],
    total: { k: "ရောင်းရငွေ (Net)", v: m.fmt(z.net) },
  });

  out.push({
    id: "credit",
    title: "ငွေချေ / အကြွေး",
    lines: [
      { k: "ဆိုင်မှာ ငွေချေပြီး", v: m.fmt(z.paidAtSale) },
      { k: "အကြွေး ရောင်း", v: m.fmt(z.creditSold), bold: !!z.creditSold },
      ...(z.creditSold ? [{ k: "အဲဒီထဲက အခု ကျန်နေ", v: m.fmt(z.creditOpen), sub: true }] : []),
      { k: `အကြွေး ပြန်ဆပ် ရ (${fmtN(z.repayCount)} ကြိမ်)`, v: m.fmt(z.repay) },
    ],
  });

  const takings = z.methods.reduce((t, x) => t + x.sale + x.repay, 0);
  out.push({
    id: "methods",
    title: "ငွေဝင် — ငွေပေးနည်းအလိုက်",
    lines: z.methods.flatMap((x) => {
      const rows: Line[] = [{ k: methodLabel(x.method), v: m.fmt(x.sale + x.repay), bold: true }];
      if (x.repay) rows.push({ k: "ရောင်းရ", v: m.fmt(x.sale), sub: true }, { k: "အကြွေး ပြန်ဆပ်", v: m.fmt(x.repay), sub: true });
      return rows;
    }),
    total: { k: "ငွေဝင် စုစုပေါင်း", v: m.fmt(takings) },
  });

  const cash = z.methods.find((x) => x.method === "cash");
  // Foreign cash sits in its own pile; its change came out of the shop-currency cash.
  const fxIn = z.fx.reduce((t, x) => t + x.value, 0);
  const fxOut = z.fx.reduce((t, x) => t + x.change, 0);
  if (z.fx.length)
    out.push({
      id: "fx",
      title: "နိုင်ငံခြားငွေ",
      lines: z.fx.flatMap((x) => {
        const f = money(x.code);
        const rows: Line[] = [
          { k: `${f.unit} (${fmtN(x.n)} ကြိမ်)`, v: f.fmt(x.amount), bold: true },
          { k: `${m.unit} တန်ဖိုး (ဘေလ်ထဲ တွက်)`, v: m.fmt(x.value), sub: true },
        ];
        if (x.change) rows.push({ k: `${m.unit} နဲ့ ပြန်အမ်း`, v: `-${m.fmt(x.change)}`, sub: true });
        return rows;
      }),
    });
  out.push({
    id: "drawer",
    title: "ငွေအံဆွဲ",
    lines: [
      { k: z.fx.length ? `${m.unit} ငွေသား ရှိရမယ်` : "ငွေသား ရ (ရောင်း + ပြန်ဆပ်)", v: m.fmt((cash?.sale ?? 0) + (cash?.repay ?? 0) - fxIn - fxOut), bold: true },
      ...z.fx.map((x) => ({ k: `${money(x.code).unit} ငွေသား ရှိရမယ်`, v: money(x.code).fmt(x.amount), bold: true })),
      { k: "Tip (ဝန်ထမ်းအတွက်၊ ရောင်းရငွေ မဟုတ်)", v: m.fmt(z.tip) },
      { k: "ရေတွက်ရ ငွေသား", v: "................" },
      { k: "ပို / လို", v: "................" },
    ],
  });

  if (z.cost !== null)
    out.push({
      id: "profit",
      title: "အမြတ်",
      lines: [
        { k: "ရောင်းရငွေ", v: m.fmt(z.net) },
        { k: "ဝယ်ရင်း", v: `-${m.fmt(z.cost)}` },
        { k: "Margin", v: `${z.net ? Math.round(((z.net - z.cost) / z.net) * 100) : 0}%`, sub: true },
      ],
      total: { k: "အကြမ်း အမြတ်", v: m.fmt(z.net - z.cost) },
    });

  if (z.byStaff.length)
    out.push({
      id: "staff",
      title: "ရောင်းသူ အလိုက်",
      lines: z.byStaff.map((s) => ({ k: `${s.name ?? "ပိုင်ရှင်"} (${fmtN(s.orders)})`, v: m.fmt(s.amount) })),
    });

  out.push({
    id: "top",
    title: "အရောင်းရဆုံး ပစ္စည်း",
    lines: z.top.length ? z.top.map((t, i) => ({ k: `${i + 1}. ${t.name} × ${fmtN(t.qty)}`, v: m.fmt(t.amount) })) : [{ k: "ဒီနေ့ ရောင်းထားတာ မရှိပါ", v: "" }],
  });
  return out;
}

export type ZMeta = { info: ReceiptInfo; printedAt: string; printedBy: string };

export function ZDocument({ z, meta, paper }: { z: ZReport; meta: ZMeta; paper: "58" | "80" | "a4" }) {
  return paper === "a4" ? <ZPage z={z} meta={meta} /> : <ZRoll z={z} meta={meta} narrow={paper === "58"} />;
}

function metaRows(z: ZReport, meta: ZMeta): Line[] {
  return [
    { k: "ရက်စွဲ", v: `${fmtYmd(z.day, true)} (${weekday(z.day)})` },
    { k: "ပြေစာ", v: z.firstNo !== null ? `#${String(z.firstNo).padStart(5, "0")} – #${String(z.lastNo).padStart(5, "0")}` : "—" },
    { k: "ထုတ်ချိန်", v: fmtAt(meta.printedAt) },
    { k: "ထုတ်သူ", v: meta.printedBy },
  ];
}

/* ---------- thermal roll ---------- */

function ZRoll({ z, meta, narrow }: { z: ZReport; meta: ZMeta; narrow: boolean }) {
  const m = money(meta.info.currency);
  return (
    <div className="text-black" style={{ fontSize: narrow ? 11 : 12.5, lineHeight: 1.55, ...EXACT }}>
      <div className="text-center">
        <p className="break-words font-extrabold leading-[1.5]" style={{ fontSize: narrow ? 16 : 20 }}>
          {meta.info.name}
        </p>
        {meta.info.address ? <p className="whitespace-pre-line break-words">{meta.info.address}</p> : null}
        {meta.info.phone ? <p className="num">☎ {meta.info.phone}</p> : null}
      </div>
      <p className="my-2 bg-black py-0.5 text-center font-extrabold text-white" style={{ fontSize: narrow ? 13 : 15 }}>
        နေ့ချုပ် စာရင်း (Z-report)
      </p>
      {metaRows(z, meta).map((l) => (
        <Row key={l.k} l={l} text />
      ))}

      {sections(z, m).map((s) => (
        <section key={s.id} className="mt-2">
          <p className="border-y-[1.5px] border-black py-0.5 font-bold">{s.title}</p>
          <div className="mt-0.5 space-y-px">
            {s.lines.map((l, i) => (
              <Row key={i} l={l} />
            ))}
          </div>
          {s.total ? (
            <div className="mt-1 flex items-baseline justify-between gap-2 bg-black px-1.5 py-0.5 font-extrabold text-white" style={{ fontSize: narrow ? 12.5 : 14.5 }}>
              <span className="min-w-0">{s.total.k}</span>
              <span className="num shrink-0 whitespace-nowrap">{s.total.v}</span>
            </div>
          ) : null}
        </section>
      ))}

      <div className="mt-5 grid grid-cols-2 gap-3 text-center" style={{ fontSize: narrow ? 10 : 11 }}>
        {["ငွေကိုင်", "စစ်ဆေးသူ"].map((t) => (
          <div key={t}>
            <div className="h-7 border-b border-dotted border-black" />
            <p className="mt-0.5">{t}</p>
          </div>
        ))}
      </div>
      <p className="mt-2 text-center" style={{ fontSize: narrow ? 9 : 10 }}>
        Powered by EasyPOS
      </p>
    </div>
  );
}

function Row({ l, text }: { l: Line; text?: boolean }) {
  return (
    <div className={`flex justify-between gap-2 ${l.bold ? "font-bold" : ""} ${l.sub ? "pl-2.5 text-[.92em]" : ""}`}>
      <span className={`min-w-0 break-words ${text ? "shrink-0" : ""}`}>{l.sub ? `· ${l.k}` : l.k}</span>
      <span className={`num text-right ${text ? "min-w-0 break-words" : "shrink-0 whitespace-nowrap"}`}>{l.v}</span>
    </div>
  );
}

/* ---------- A4 sheet ---------- */

function ZPage({ z, meta }: { z: ZReport; meta: ZMeta }) {
  const m = money(meta.info.currency);
  const cell = "border border-[#6b6b6b] px-[2mm] py-[1mm]";
  const all = sections(z, m);
  return (
    <div className="text-black" style={{ lineHeight: 1.6, ...EXACT }}>
      <header className="flex items-start justify-between gap-6 border-b-2 border-black pb-[3mm]">
        <div className="min-w-0">
          <p className="break-words text-[1.7em] font-extrabold leading-[1.5]">{meta.info.name}</p>
          {meta.info.address ? <p className="whitespace-pre-line break-words">{meta.info.address}</p> : null}
          {meta.info.phone ? <p className="num">ဖုန်း {meta.info.phone}</p> : null}
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[1.45em] font-extrabold leading-[1.5]">နေ့ချုပ် စာရင်း</p>
          <p className="text-[.85em] tracking-[.2em]">Z-REPORT</p>
        </div>
      </header>

      <dl className="mt-[3mm] grid grid-cols-2 gap-x-[8mm] gap-y-[.5mm]">
        {metaRows(z, meta).map((l) => (
          <div key={l.k} className="flex gap-[2mm]">
            <dt className="shrink-0">{l.k} :</dt>
            <dd className="num min-w-0 break-words font-semibold">{l.v}</dd>
          </div>
        ))}
      </dl>

      {/* headline numbers */}
      <div className="mt-[4mm] grid grid-cols-4 gap-[3mm]">
        {[
          ["ရောင်းရငွေ", m.fmt(z.net)],
          ["အော်ဒါ", fmtN(z.orders)],
          ["ငွေဝင်", m.fmt(z.methods.reduce((t, x) => t + x.sale + x.repay, 0))],
          ["အကြွေး ရောင်း", m.fmt(z.creditSold)],
        ].map(([k, v]) => (
          <div key={k} className="rounded-[2mm] border-[1.5px] border-black px-[3mm] py-[2mm]">
            <p className="text-[.9em]">{k}</p>
            <p className="num text-[1.5em] font-extrabold leading-[1.4]">{v}</p>
          </div>
        ))}
      </div>

      <div className="mt-[4mm] grid grid-cols-2 items-start gap-[5mm]">
        {all.map((s) => (
          <table key={s.id} className={`w-full break-inside-avoid border-collapse ${s.id === "top" ? "col-span-2" : ""}`}>
            <thead>
              <tr>
                <th colSpan={2} className={`${cell} bg-[#e4e4e7] text-left font-bold`}>
                  {s.title}
                </th>
              </tr>
            </thead>
            <tbody>
              {s.lines.map((l, i) => (
                <tr key={i} className={l.bold ? "font-bold" : ""}>
                  <td className={`${cell} break-words ${l.sub ? "pl-[6mm] text-[.92em]" : ""}`}>{l.k}</td>
                  <td className={`${cell} num w-[32%] whitespace-nowrap text-right`}>{l.v}</td>
                </tr>
              ))}
              {s.total ? (
                <tr className="font-extrabold">
                  <td className={`${cell} bg-[#e4e4e7]`}>{s.total.k}</td>
                  <td className={`${cell} num whitespace-nowrap bg-[#e4e4e7] text-right text-[1.1em]`}>{s.total.v}</td>
                </tr>
              ) : null}
            </tbody>
          </table>
        ))}
      </div>

      <section className="mt-[12mm] flex break-inside-avoid justify-between gap-12 text-center">
        {["ငွေကိုင် လက်မှတ်", "စစ်ဆေးသူ လက်မှတ်"].map((t) => (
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
