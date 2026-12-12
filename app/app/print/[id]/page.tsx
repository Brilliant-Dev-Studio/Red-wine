import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DeliveryLabel, LABEL_PAGE } from "@/app/_components/print/delivery-label";
import { PaperFrame } from "@/app/_components/print/paper-frame";
import { PAPER_CSS, PrintDocument } from "@/app/_components/print/print-doc";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { getPendingPrintDoc, getPrintDoc } from "@/lib/print-data";
import { requireShop } from "@/lib/session";
import { isLabelSize, isPaper } from "@/lib/shop-settings";
import { PrintBar } from "./print-bar";

export const metadata: Metadata = { title: "Print — EasyPOS" };

/* Outside the (shop) group on purpose: no sidebar or header, only the paper.
   ?doc=label prints a delivery label (?size=100x150|80) instead of the receipt.
   ?paper=58|80|a5|a4 overrides the shop default; ?auto=1 opens the print
   dialog once fonts are ready; ?tendered= adds cash taken / change (POS). */
export default function PrintPage({ params, searchParams }: PageProps<"/app/print/[id]">) {
  return (
    <main className="pf-desk min-h-svh print:bg-white">
      <Suspense
        fallback={
          <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="mx-auto max-w-[420px] space-y-3 px-4 py-6">
            <Skeleton className="h-12 w-full rounded-2xl" />
            <Skeleton className="h-[520px] w-full rounded-lg" />
          </div>
        }
      >
        <Doc params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Doc({ params, searchParams }: { params: PageProps<"/app/print/[id]">["params"]; searchParams: PageProps<"/app/print/[id]">["searchParams"] }) {
  const [{ shop }, { id }, sp] = await Promise.all([requireShop(), params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  // A sale's receipt, or an open pending bill printed as an invoice.
  const doc = (await getPrintDoc(shop, id)) ?? (await getPendingPrintDoc(shop, id));
  if (!doc) notFound();
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : sp[k]);
  const paper = isPaper(one("paper")) ? (one("paper") as typeof doc.info.paper) : doc.info.paper;
  const t = Number(one("tendered"));
  const tendered = Number.isInteger(t) && t > 0 ? t : null;
  const css = PAPER_CSS[paper];
  const thermal = paper === "58" || paper === "80";

  if (one("doc") === "label") {
    const size = isLabelSize(one("size")) ? one("size") : "100x150";
    return (
      <>
        <style>{`${LABEL_PAGE[size as "100x150" | "80"]}
.label-big { width: 100mm; height: 150mm; padding: 4mm; font-size: 13px; overflow: hidden; }
.label-roll { width: 78mm; padding: 3mm; font-size: 12.5px; }
.label-break { break-after: page; }
@media screen and (max-width: 440px) { .label-big { zoom: .84 } }
@media print { html, body { background: #fff !important; } .label-roll { width: 72mm; padding: 0; } .label-big { zoom: 1; } }`}</style>
        <PrintBar id={id} doc="label" size={size as "100x150" | "80"} paper={paper} auto={one("auto") === "1"} tendered={null} />
        <DeliveryLabel doc={doc} size={size as "100x150" | "80"} />
      </>
    );
  }

  return (
    <>
      {/* paper size for the print dialog; screen shows the same width */}
      <style>{`${css.page}
.sheet { font-size: ${css.font}; }
/* phones: shrink page invoices to fit instead of scrolling sideways */
@media screen and (max-width: 820px) { .sheet-a4 { zoom: .95 } }
@media screen and (max-width: 700px) { .sheet-a4 { zoom: .85 } }
@media screen and (max-width: 520px) { .sheet-a4 { zoom: .65 } }
@media screen and (max-width: 420px) { .sheet-a4 { zoom: .47 } .sheet-a5 { zoom: .6 } }
@media print { html, body { background: #fff !important; } .sheet { zoom: 1 !important; } }`}</style>
      <PrintBar id={id} doc="receipt" paper={paper} auto={one("auto") === "1"} tendered={tendered} save={one("save") === "png" || one("save") === "pdf" ? (one("save") as "png" | "pdf") : null} fileName={doc.no ? `receipt-${doc.no.replace(/[^\w-]/g, "")}` : "invoice"} />
      <div className={`flex justify-center px-3 pb-12 print:p-0 ${thermal ? "pt-6" : "pt-8"}`}>
        <div className={`sheet sheet-${paper}`}>
          <PaperFrame kind={thermal ? "roll" : (paper as "a4" | "a5")} width={css.width}>
            <PrintDocument doc={doc} paper={paper} tendered={tendered} />
          </PaperFrame>
        </div>
      </div>
    </>
  );
}
