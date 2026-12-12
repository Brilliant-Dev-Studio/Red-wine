"use client";

import { useId, useState } from "react";
import type { PrintDoc } from "@/lib/print-data";
import { MoneyText, useMoney } from "@/app/_components/money";
import type { LabelSize } from "@/lib/shop-settings";

/*
 * Delivery label for a parcel. The panel on the left lets the seller fix the
 * address, cash-on-delivery amount and box count for this print only (nothing
 * is saved); the label itself is big black type a courier can read at arm's
 * length. Several boxes print one label each ("1/2", "2/2").
 */

type Fields = { name: string; phone: string; address: string; cod: number; note: string; items: boolean; parcels: number };

export const LABEL_PAGE: Record<LabelSize, string> = {
  "100x150": "@page { size: 100mm 150mm; margin: 0 }",
  "80": "@page { margin: 0 }",
};

export function DeliveryLabel({ doc, size }: { doc: PrintDoc; size: LabelSize }) {
  const [f, setF] = useState<Fields>({
    name: doc.customer?.name ?? "",
    phone: doc.customer?.phone ?? "",
    address: doc.customer?.address ?? "",
    cod: doc.due,
    note: "",
    items: true,
    parcels: 1,
  });
  const set = <K extends keyof Fields>(k: K, v: Fields[K]) => setF((x) => ({ ...x, [k]: v }));
  const id = useId();
  const input =
    "h-12 w-full rounded-2xl bg-white px-4 text-[16px] outline-none ring-1 ring-black/10 placeholder:text-ink-dim/60 focus:ring-2 focus:ring-pink-400";

  return (
    <div className="mx-auto grid max-w-[1000px] gap-5 px-3 pb-10 pt-4 md:grid-cols-[minmax(0,340px)_auto] md:items-start md:justify-center print:block print:p-0">
      {/* edit panel (screen only) */}
      <section aria-label="Label အချက်အလက်" className="space-y-4 rounded-3xl bg-white p-5 ring-1 ring-black/[.06] md:sticky md:top-24 print:hidden">
        <p className="rounded-2xl bg-sky-50 px-3.5 py-2.5 text-[13px] leading-[1.6] text-sky-900">ဒီမှာ ပြင်တာ ဒီ print အတွက်ပဲ၊ ဖောက်သည် စာရင်းကို မပြောင်းဘူး။</p>
        <div>
          <label htmlFor={`${id}-name`} className="mb-1.5 block text-[13px] font-semibold text-ink-dim">
            လက်ခံသူ
          </label>
          <input id={`${id}-name`} value={f.name} onChange={(e) => set("name", e.target.value)} autoComplete="off" placeholder="နာမည်" className={input} />
        </div>
        <div>
          <label htmlFor={`${id}-phone`} className="mb-1.5 block text-[13px] font-semibold text-ink-dim">
            ဖုန်း
          </label>
          <input id={`${id}-phone`} value={f.phone} onChange={(e) => set("phone", e.target.value)} type="tel" inputMode="tel" autoComplete="off" placeholder="09…" className={`num ${input}`} />
        </div>
        <div>
          <label htmlFor={`${id}-addr`} className="mb-1.5 block text-[13px] font-semibold text-ink-dim">
            လိပ်စာ
          </label>
          <textarea id={`${id}-addr`} value={f.address} onChange={(e) => set("address", e.target.value)} rows={3} placeholder="အမှတ်၊ လမ်း၊ ရပ်ကွက်၊ မြို့နယ်၊ မြို့" className={`${input} h-auto py-3 leading-[1.6]`} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor={`${id}-cod`} className="mb-1.5 block text-[13px] font-semibold text-ink-dim">
              COD (ကောက်ရမယ့်ငွေ)
            </label>
            <MoneyText
              id={`${id}-cod`}
              value={f.cod}
              onValue={(v) => set("cod", v)}
              blankZero
              autoComplete="off"
              placeholder="0 = ငွေချေပြီး"
              className={`num ${input}`}
            />
          </div>
          <div>
            <span className="mb-1.5 block text-[13px] font-semibold text-ink-dim" id={`${id}-boxes`}>
              ထုပ် အရေအတွက်
            </span>
            <div className="flex h-12 items-center rounded-2xl ring-1 ring-black/10" role="group" aria-labelledby={`${id}-boxes`}>
              <button type="button" onClick={() => set("parcels", Math.max(1, f.parcels - 1))} disabled={f.parcels <= 1} aria-label="တစ်ထုပ် လျှော့" className="grid h-12 w-11 place-items-center text-[20px] font-semibold disabled:opacity-30">
                −
              </button>
              <span className="num flex-1 text-center text-[16px] font-bold" aria-live="polite">
                {f.parcels}
              </span>
              <button type="button" onClick={() => set("parcels", Math.min(20, f.parcels + 1))} aria-label="တစ်ထုပ် တိုး" className="grid h-12 w-11 place-items-center text-[20px] font-semibold">
                +
              </button>
            </div>
          </div>
        </div>
        <div>
          <label htmlFor={`${id}-note`} className="mb-1.5 block text-[13px] font-semibold text-ink-dim">
            မှတ်ချက်
          </label>
          <input id={`${id}-note`} value={f.note} onChange={(e) => set("note", e.target.value)} autoComplete="off" placeholder="ဥပမာ — ကျိုးလွယ်သည်၊ ညနေ ပို့ပေးပါ" className={input} />
          <div className="mt-2 flex flex-wrap gap-2">
            {["ကျိုးလွယ်သည် ⚠", "မှောက်မထားရ", "ရေမစိုရ", "ဖုန်းဆက်ပြီးမှ ပို့ပါ"].map((t) => (
              <button key={t} type="button" onClick={() => set("note", f.note ? `${f.note}၊ ${t}` : t)} className="h-11 rounded-full px-3.5 text-[13px] font-semibold ring-1 ring-black/10 hover:bg-[#f4f1f2]">
                + {t}
              </button>
            ))}
          </div>
        </div>
        <button type="button" role="switch" aria-checked={f.items} onClick={() => set("items", !f.items)} className="flex min-h-11 w-full items-center gap-3 text-left">
          <span className="flex-1 text-[14px] font-semibold">ပစ္စည်း စာရင်း ထည့်မယ်</span>
          <span aria-hidden className={`relative h-7 w-12 shrink-0 rounded-full transition-colors motion-reduce:transition-none ${f.items ? "bg-pink-600" : "bg-[#d9d4d6]"}`}>
            <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-[left] motion-reduce:transition-none ${f.items ? "left-[22px]" : "left-0.5"}`} />
          </span>
        </button>
      </section>

      {/* the labels */}
      <div className="flex flex-col items-center gap-4 print:block">
        {Array.from({ length: f.parcels }, (_, i) => (
          <Label key={i} doc={doc} f={f} size={size} box={f.parcels > 1 ? `${i + 1}/${f.parcels}` : null} last={i === f.parcels - 1} />
        ))}
      </div>
    </div>
  );
}

function Label({ doc, f, size, box, last }: { doc: PrintDoc; f: Fields; size: LabelSize; box: string | null; last: boolean }) {
  const m = useMoney();
  const cod = f.cod;
  const big = size === "100x150";
  const shown = doc.lines.slice(0, big ? 6 : 10);
  const more = doc.lines.length - shown.length;
  const date = new Date(doc.at).toLocaleDateString("en-GB", { timeZone: "Asia/Yangon", day: "2-digit", month: "2-digit", year: "numeric" });

  return (
    <article
      className={`label-sheet flex flex-col bg-white text-black print:shadow-none ${big ? "label-big" : "label-roll paper"} ${last ? "" : "label-break"}`}
      style={{ lineHeight: 1.5 }}
    >
      {/* sender + order */}
      <header className="flex items-start justify-between gap-3 border-b-2 border-black pb-[2mm]">
        <div className="min-w-0">
          <p className="text-[.75em] font-semibold">ပို့သူ</p>
          <p className="break-words font-bold">{doc.sender.name}</p>
          {doc.sender.phone ? <p className="num text-[.9em]">{doc.sender.phone}</p> : null}
        </div>
        <div className="shrink-0 text-right">
          <p className="num text-[1.15em] font-bold">{doc.no ?? "—"}</p>
          <p className="num text-[.85em]">{date}</p>
        </div>
      </header>

      {/* receiver */}
      <section className="py-[2.5mm]">
        <p className="text-[.75em] font-semibold">လက်ခံသူ</p>
        <p className="break-words text-[1.45em] font-bold leading-[1.5]">{f.name || "—"}</p>
        <p className="num text-[1.6em] font-bold leading-[1.4] tracking-wide">{f.phone || "—"}</p>
        <p className="mt-[1mm] whitespace-pre-line break-words text-[1.05em] leading-[1.6]">{f.address || "လိပ်စာ —"}</p>
      </section>

      {/* COD / paid */}
      <section className={`flex items-center justify-between gap-3 rounded-[2mm] border-[3px] border-black px-[3mm] py-[2mm] ${cod ? "" : "border-dashed"}`}>
        <div>
          <p className="font-bold">{cod ? "COD · ကောက်ရန်ငွေ" : "ငွေချေပြီး"}</p>
          <p className="text-[.8em]">{cod ? "ပစ္စည်း ပေးချိန် ယူပါ" : "PAID · ငွေ မယူရ"}</p>
        </div>
        <p className="num whitespace-nowrap text-[1.9em] font-black leading-none">{`${m.fmt(cod)} ${m.symbol}`}</p>
      </section>

      {f.note ? <p className="mt-[2mm] break-words rounded-[1.5mm] bg-black px-[2.5mm] py-[1.5mm] font-bold text-white print:[-webkit-print-color-adjust:exact] print:[print-color-adjust:exact]">{f.note}</p> : null}

      {f.items ? (
        <ul className="mt-[2mm] space-y-[.5mm] border-t border-dashed border-black pt-[1.5mm] text-[.85em]">
          {shown.map((l, i) => (
            <li key={i} className="flex justify-between gap-2">
              <span className="min-w-0 truncate">{l.name}</span>
              <span className="num shrink-0">
                × {l.qty} {l.unit ?? ""}
              </span>
            </li>
          ))}
          {more > 0 ? <li>+ နောက်ထပ် {more} မျိုး</li> : null}
          <li className="num flex justify-between gap-2 font-semibold">
            <span>စုစုပေါင်း</span>
            <span>{doc.qty} ခု</span>
          </li>
        </ul>
      ) : null}

      <footer className="mt-auto flex items-end justify-between gap-3 pt-[2mm]">
        <p className="text-[.7em]">EasyPOS</p>
        {box ? <p className="num rounded-[1.5mm] border-2 border-black px-[2mm] text-[1.3em] font-black">{box}</p> : null}
      </footer>
    </article>
  );
}
