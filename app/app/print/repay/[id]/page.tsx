import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PaperFrame } from "@/app/_components/print/paper-frame";
import { PAPER_CSS } from "@/app/_components/print/print-doc";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { requireShop } from "@/lib/session";
import { PAPER_INFO, receiptInfo } from "@/lib/shop-settings";
import { getRepayDoc } from "@/lib/statement-data";
import { pageStyle } from "../../_components/credit-bits";
import { DocBar } from "../../_components/doc-bar";
import { RepayDocument } from "./repay-doc";

export const metadata: Metadata = { title: "အကြွေးဆပ် ပြေစာ — EasyPOS" };

const PAPERS = ["58", "80", "a5"] as const;
type RepayPaper = (typeof PAPERS)[number];
const isRepayPaper = (v: unknown): v is RepayPaper => (PAPERS as readonly unknown[]).includes(v);

/* Receipt for one credit repayment. [id] is the repayment id (the repay id
   its payment rows share). ?paper=58|80|a5, ?auto=1 opens the print dialog. */
export default function RepayPrintPage({ params, searchParams }: PageProps<"/app/print/repay/[id]">) {
  return (
    <main className="pf-desk min-h-svh print:bg-white">
      <Suspense
        fallback={
          <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="mx-auto max-w-[420px] space-y-3 px-4 py-6">
            <Skeleton className="h-[108px] w-full rounded-2xl" />
            <Skeleton className="h-[440px] w-full rounded-lg" />
          </div>
        }
      >
        <Doc params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Doc({ params, searchParams }: Pick<PageProps<"/app/print/repay/[id]">, "params" | "searchParams">) {
  const [{ shop }, { id }, sp] = await Promise.all([requireShop({ perm: "credit" }), params, searchParams]);
  const d = await getRepayDoc(shop, id);
  if (!d) notFound();
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : sp[k]);
  const fallback = receiptInfo(shop).paper;
  const paper: RepayPaper = isRepayPaper(one("paper")) ? (one("paper") as RepayPaper) : isRepayPaper(fallback) ? fallback : "a5";
  const css = PAPER_CSS[paper];
  const roll = paper !== "a5";

  return (
    <>
      <style>{pageStyle(css.page, css.font)}</style>
      <DocBar papers={PAPERS.map((p) => ({ key: p, ...PAPER_INFO[p], href: `/app/print/repay/${id}?paper=${p}`, on: p === paper }))} auto={one("auto") === "1"} roll={roll} />
      <div className={`flex justify-center px-3 pb-12 print:p-0 ${roll ? "pt-6" : "pt-8"}`}>
        <div className={`sheet sheet-${paper}`}>
          <PaperFrame kind={roll ? "roll" : "a5"} width={css.width}>
            <RepayDocument d={d} paper={paper} />
          </PaperFrame>
        </div>
      </div>
    </>
  );
}
