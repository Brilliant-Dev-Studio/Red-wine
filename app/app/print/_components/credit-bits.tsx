import type { CSSProperties } from "react";
import type { ReceiptInfo } from "@/lib/shop-settings";

/* Small pieces shared by the customer statement and the repayment receipt.
   Black only (thermal printers), Myanmar line-height ≥ 1.5. */

export const EXACT: CSSProperties = { WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" };

export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { timeZone: "Asia/Yangon", day: "2-digit", month: "2-digit", year: "numeric" });
export const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { timeZone: "Asia/Yangon", hour: "numeric", minute: "2-digit" });
export const when = (iso: string) => `${fmtDate(iso)}  ${fmtTime(iso)}`;
/** YYYY-MM-DD → DD/MM/YYYY. */
export const ymd = (d: string) => d.split("-").reverse().join("/");

/** Shop name, tagline, address, phone — centred on rolls, left on pages. */
export function ShopHead({ info, narrow, page }: { info: ReceiptInfo; narrow?: boolean; page?: boolean }) {
  return (
    <div className={page ? "min-w-0" : "text-center"}>
      <p className="break-words font-extrabold leading-[1.5]" style={{ fontSize: page ? "1.7em" : narrow ? 16 : 20 }}>
        {info.name}
      </p>
      {info.tagline ? <p className="break-words font-semibold leading-[1.5]">{info.tagline}</p> : null}
      {info.address ? <p className="whitespace-pre-line break-words">{info.address}</p> : null}
      {info.phone ? <p className="num">☎ {info.phone}</p> : null}
    </div>
  );
}

export function Row({ k, v, bold, text }: { k: string; v: string; bold?: boolean; text?: boolean }) {
  return (
    <div className={`flex justify-between gap-2 ${bold ? "font-bold" : ""}`}>
      <span className={`min-w-0 ${text ? "shrink-0" : ""}`}>{k}</span>
      <span className={`text-right ${text ? "min-w-0 break-words" : "num shrink-0 whitespace-nowrap"}`}>{v}</span>
    </div>
  );
}

export function Foot({ info, narrow }: { info: ReceiptInfo; narrow?: boolean }) {
  return (
    <div className="mt-2 break-inside-avoid border-t-[1.5px] border-black pt-1.5 text-center">
      {info.thanks ? (
        <p className="font-extrabold leading-[1.5]" style={{ fontSize: narrow ? 13 : 15 }}>
          {info.thanks}
        </p>
      ) : null}
      {info.footer ? <p className="whitespace-pre-line break-words">{info.footer}</p> : null}
      <p className="mt-1" style={{ fontSize: narrow ? 9 : 10 }}>
        Powered by EasyPOS
      </p>
    </div>
  );
}

/** The paper-size CSS for a print page, plus phone zoom for page sizes. */
export function pageStyle(page: string, font: string) {
  return `${page}
.sheet { font-size: ${font}; }
@media screen and (max-width: 820px) { .sheet-a4 { zoom: .95 } }
@media screen and (max-width: 700px) { .sheet-a4 { zoom: .85 } }
@media screen and (max-width: 520px) { .sheet-a4 { zoom: .65 } }
@media screen and (max-width: 420px) { .sheet-a4 { zoom: .47 } .sheet-a5 { zoom: .6 } }
@media print { html, body { background: #fff !important; } .sheet { zoom: 1 !important; } }`;
}
