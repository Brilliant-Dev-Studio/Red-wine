import type { CSSProperties } from "react";
import { BrandMark } from "@/app/_components/logo";
import { methodLabel } from "@/app/_components/payment-method";
import { invoiceNo, invoiceStatusLabel } from "@/lib/invoice-format";
import type { InvoiceDoc } from "@/lib/invoices";
import { PACKAGE_NAME, PACKAGE_PLAN, planName } from "@/lib/pricing";

/*
 * EasyPOS package invoice, A4. Fluid on screen (no sideways scroll on phones),
 * one A4 page in print; "Save as PDF" in the print dialog makes the PDF, which
 * keeps Myanmar text shaped correctly. Line-height stays ≥ 1.5.
 */

const EXACT: CSSProperties = { WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" };
const fmt = (n: number) => new Intl.NumberFormat("en-US").format(n);
const day = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Yangon", day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));

export function InvoiceDocument({ inv }: { inv: InvoiceDoc }) {
  // Invoices from before the single package still name their plan.
  const item = inv.plan === PACKAGE_PLAN ? `${PACKAGE_NAME} package` : `EasyPOS ${planName(inv.plan)} plan`;
  const list = inv.unitPrice * inv.months;
  const discount = list > inv.amount ? list - inv.amount : 0;
  const stamp =
    inv.status === "paid"
      ? "border-emerald-600 text-emerald-700"
      : inv.status === "void"
        ? "border-neutral-400 text-neutral-500"
        : "border-pink-600 text-pink-700";

  return (
    <article className="invoice mx-auto w-full max-w-[210mm] bg-white p-5 text-[#141012] shadow-[0_10px_40px_-20px_rgba(0,0,0,.35)] sm:p-10 print:max-w-none print:p-0 print:shadow-none" style={{ lineHeight: 1.6, ...EXACT }}>
      {/* header */}
      <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#141012] pb-5">
        <div className="flex items-center gap-3">
          <BrandMark size={44} />
          <div>
            <p className="text-[22px] font-bold leading-tight">
              <span className="text-pink-600">easy</span>POS
            </p>
            <p className="text-[12.5px] text-neutral-600">ဆိုင်တွေအတွက် POS စနစ်</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[22px] font-bold leading-tight tracking-wide">INVOICE</p>
          <p className="text-[13px] text-neutral-600">ငွေတောင်းခံလွှာ</p>
          <p className="num mt-1 text-[15px] font-semibold">{invoiceNo(inv.number)}</p>
        </div>
      </header>

      {/* parties + dates */}
      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-wider text-neutral-500">ပေးရမယ့်သူ</p>
          <p className="mt-1 break-words text-[16px] font-bold">{inv.shopName}</p>
          <p className="break-words text-[14px]">{inv.ownerName}</p>
          <p className="break-all text-[14px] text-neutral-700">{inv.ownerEmail}</p>
          {inv.phone ? <p className="num text-[14px] text-neutral-700">{inv.phone}</p> : null}
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[14px] sm:justify-self-end">
          <dt className="text-neutral-500">ထုတ်တဲ့ရက်</dt>
          <dd className="num text-right font-semibold">{day(inv.createdAt)}</dd>
          {inv.status === "paid" && inv.paidAt ? (
            <>
              <dt className="text-neutral-500">ငွေရတဲ့ရက်</dt>
              <dd className="num text-right font-semibold">{day(inv.paidAt)}</dd>
            </>
          ) : (
            <>
              <dt className="text-neutral-500">ပေးရမယ့်ရက်</dt>
              <dd className="num text-right font-semibold">{day(inv.dueAt)}</dd>
            </>
          )}
          <dt className="text-neutral-500">အခြေအနေ</dt>
          <dd className="text-right">
            <span className={`inline-block whitespace-nowrap rounded-md border-2 px-2 text-[13px] font-bold ${stamp}`}>{invoiceStatusLabel[inv.status]}</span>
          </dd>
        </dl>
      </div>

      {/* line */}
      <table className="mt-8 w-full table-fixed text-[14px]">
        <thead>
          <tr className="bg-[#141012] text-left text-white">
            <th className="px-3 py-2 font-semibold">အကြောင်းအရာ</th>
            <th className="hidden w-[22%] px-3 py-2 text-right font-semibold sm:table-cell">တစ်လ</th>
            <th className="w-[14%] px-2 py-2 text-center font-semibold">လ</th>
            <th className="w-[28%] px-3 py-2 text-right font-semibold sm:w-[24%]">ပမာဏ</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-neutral-300 align-top">
            <td className="px-3 py-3">
              <p className="font-semibold">{item}</p>
              <p className="num text-[13px] text-neutral-600">
                {day(inv.periodFrom)} – {day(inv.periodTo)}
              </p>
              <p className="num text-[13px] text-neutral-600 sm:hidden">တစ်လ {fmt(inv.unitPrice)} ကျပ်</p>
            </td>
            <td className="num hidden px-3 py-3 text-right sm:table-cell">{fmt(inv.unitPrice)}</td>
            <td className="num px-2 py-3 text-center">{inv.months}</td>
            <td className="num px-3 py-3 text-right font-semibold">{fmt(list)}</td>
          </tr>
          {discount ? (
            <tr className="border-b border-neutral-300">
              <td className="px-3 py-2" colSpan={2}>
                လျှော့ဈေး
              </td>
              <td className="hidden sm:table-cell" />
              <td className="num px-3 py-2 text-right">−{fmt(discount)}</td>
            </tr>
          ) : null}
        </tbody>
      </table>

      <div className="mt-4 flex justify-end">
        <div className="w-full max-w-[300px] rounded-lg bg-pink-50 px-4 py-3">
          <div className="flex items-baseline justify-between gap-4">
            <span className="text-[14px] font-semibold">{inv.status === "paid" ? "ရပြီးငွေ" : "ပေးရမယ့်ငွေ"}</span>
            <span className="num text-[22px] font-bold">
              {fmt(inv.amount)} <span className="text-[13px] font-semibold">ကျပ်</span>
            </span>
          </div>
          {inv.status === "paid" && inv.method ? <p className="mt-1 text-right text-[13px] text-neutral-600">{methodLabel(inv.method)} နဲ့ ပေးပြီး</p> : null}
        </div>
      </div>

      {inv.note ? (
        <div className="mt-6 rounded-lg border border-neutral-300 px-4 py-3">
          <p className="text-[12px] font-semibold uppercase tracking-wider text-neutral-500">မှတ်ချက်</p>
          <p className="mt-1 whitespace-pre-line break-words text-[14px]">{inv.note}</p>
        </div>
      ) : null}

      <footer className="mt-10 border-t border-neutral-300 pt-4 text-[12.5px] text-neutral-600">
        <p>EasyPOS ကို အသုံးပြုတဲ့အတွက် ကျေးဇူးတင်ပါတယ်။ ဒီ invoice နဲ့ ပတ်သက်ပြီး မေးချင်တာ ရှိရင် EasyPOS ကို ဆက်သွယ်ပါ။</p>
        <p className="mt-1">ထုတ်ပေးသူ · {inv.createdByName}</p>
      </footer>
    </article>
  );
}
