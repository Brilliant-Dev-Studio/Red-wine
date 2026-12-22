import type { Metadata } from "next";
import { Suspense } from "react";
import { PaperFrame } from "@/app/_components/print/paper-frame";
import { PAPER_CSS } from "@/app/_components/print/print-doc";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { parseRange, presetLabel } from "@/lib/date-range";
import { webReports } from "@/lib/web-reports";
import { has, requireShop } from "@/lib/session";
import { receiptInfo } from "@/lib/shop-settings";
import { DocBar } from "../_components/doc-bar";
import { ReportDocument } from "./report-doc";

export const metadata: Metadata = { title: "အရောင်း အစီရင်ခံစာ (PDF) — EasyPOS" };

/* The reports page as an A4 document: ?range= or ?from=&to= (same as
   /app/reports). Print it, or pick "Save as PDF" in the print box. */
export default function ReportPrintPage({ searchParams }: PageProps<"/app/print/report">) {
  return (
    <main className="pf-desk min-h-svh print:bg-white">
      <Suspense
        fallback={
          <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="mx-auto max-w-[860px] space-y-3 px-4 py-6">
            <Skeleton className="h-12 w-full rounded-2xl" />
            <Skeleton className="h-11 w-full rounded-2xl" />
            <Skeleton className="h-[1100px] w-full rounded-lg" />
          </div>
        }
      >
        <ReportBody searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function ReportBody({ searchParams }: { searchParams: PageProps<"/app/print/report">["searchParams"] }) {
  const [{ shop, actor, shops }, sp] = await Promise.all([requireShop({ perm: "reports" }), searchParams]);
  const range = parseRange(sp.range || sp.from ? sp : { range: "month" });
  const showCost = has(actor, "viewCost");
  const { data, ops, finance, family: branches } = await webReports(shop.id, shops, range, {
    owner: actor.kind === "owner", actorId: actor.id, refund: has(actor, "refund"),
  }, showCost);
  const css = PAPER_CSS.a4;
  const query = range.preset === "custom" ? `from=${range.from}&to=${range.to}` : `range=${range.preset}`;

  return (
    <>
      <style>{`${css.page}
.sheet { font-size: 11.5px; }
@media screen and (max-width: 820px) { .sheet-a4 { zoom: .95 } }
@media screen and (max-width: 700px) { .sheet-a4 { zoom: .85 } }
@media screen and (max-width: 520px) { .sheet-a4 { zoom: .65 } }
@media screen and (max-width: 420px) { .sheet-a4 { zoom: .47 } }
@media print { html, body { background: #fff !important; } .sheet { zoom: 1 !important; } }`}</style>
      <DocBar papers={[{ key: "a4", label: "A4", hint: "PDF သိမ်းချင်ရင် Print box ရဲ့ Destination မှာ “Save as PDF” ရွေးပါ", href: `/app/print/report?${query}`, on: true }]} auto={false} roll={false}>
        <p className="min-w-0 truncate text-[14px] font-semibold leading-normal">အရောင်း အစီရင်ခံစာ</p>
      </DocBar>
      <div className="flex justify-center px-3 pb-12 pt-8 print:p-0">
        <div className="sheet sheet-a4">
          <PaperFrame kind="a4" width={css.width}>
            <ReportDocument
              data={data}
              meta={{
                info: receiptInfo(shop),
                period: range.preset === "custom" ? "ရက်ရွေး" : presetLabel[range.preset],
                from: range.from,
                to: range.to,
                printedAt: new Date().toISOString(),
                printedBy: actor.name,
                showCost,
                branches,
                operations: ops.owner ? {
                  purchases: ops.total.purchases,
                  paid: ops.total.paid + ops.total.settlements,
                  balance: ops.suppliers.reduce((sum, v) => sum + v.balance, 0),
                  difference: ops.shifts.reduce((sum, d) => sum + (d.difference ?? 0), 0),
                  ...finance.flow,
                } : undefined,
              }}
            />
          </PaperFrame>
        </div>
      </div>
    </>
  );
}
