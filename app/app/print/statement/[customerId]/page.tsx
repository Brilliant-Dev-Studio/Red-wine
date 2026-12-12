import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PaperFrame } from "@/app/_components/print/paper-frame";
import { PAPER_CSS } from "@/app/_components/print/print-doc";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { requireShop } from "@/lib/session";
import { PAPER_INFO, receiptInfo } from "@/lib/shop-settings";
import { getStatement, statementRange } from "@/lib/statement-data";
import { pageStyle } from "../../_components/credit-bits";
import { DocBar } from "../../_components/doc-bar";
import { StatementDoc } from "./statement-doc";

export const metadata: Metadata = { title: "စာရင်းရှင်းတမ်း — EasyPOS" };

const PAPERS = ["80", "a5", "a4"] as const;
type StatementPaper = (typeof PAPERS)[number];
const isStatementPaper = (v: unknown): v is StatementPaper => (PAPERS as readonly unknown[]).includes(v);

/* Customer statement for a period. ?from=YYYY-MM-DD&to=YYYY-MM-DD (default
   the last 90 days), ?paper=80|a5|a4, ?auto=1 opens the print dialog. */
export default function StatementPage({ params, searchParams }: PageProps<"/app/print/statement/[customerId]">) {
  return (
    <main className="pf-desk min-h-svh print:bg-white">
      <Suspense
        fallback={
          <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="mx-auto max-w-[760px] space-y-3 px-4 py-6">
            <Skeleton className="h-[108px] w-full rounded-2xl" />
            <Skeleton className="mx-auto h-[640px] w-full max-w-[420px] rounded-lg" />
          </div>
        }
      >
        <Doc params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Doc({ params, searchParams }: Pick<PageProps<"/app/print/statement/[customerId]">, "params" | "searchParams">) {
  const [{ shop }, { customerId }, sp] = await Promise.all([requireShop({ perm: "customers" }), params, searchParams]);
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : sp[k]);
  const { from, to } = statementRange(one("from"), one("to"));
  const s = await getStatement(shop, customerId, from, to);
  if (!s) notFound();

  const fallback = receiptInfo(shop).paper;
  const paper: StatementPaper = isStatementPaper(one("paper")) ? (one("paper") as StatementPaper) : isStatementPaper(fallback) ? fallback : "80";
  const css = PAPER_CSS[paper];
  const roll = paper === "80";
  const href = (p: StatementPaper) => `/app/print/statement/${s.customer.id}?from=${from}&to=${to}&paper=${p}`;

  return (
    <>
      <style>{pageStyle(css.page, css.font)}</style>
      <DocBar papers={PAPERS.map((p) => ({ key: p, ...PAPER_INFO[p], href: href(p), on: p === paper }))} auto={one("auto") === "1"} roll={roll}>
        {/* period: a plain GET form, so it works before hydration too */}
        <form action={`/app/print/statement/${s.customer.id}`} className="flex min-w-0 flex-wrap items-center gap-1.5 max-sm:order-last max-sm:w-full">
          <input type="hidden" name="paper" value={paper} />
          <label className="min-w-0 flex-1 sm:flex-none">
            <span className="sr-only">စမယ့်ရက်</span>
            <input type="date" name="from" defaultValue={from} max={to} required className="num h-11 w-full rounded-xl bg-white px-2.5 text-[16px] outline-none ring-1 ring-black/10 focus:ring-2 focus:ring-pink-400 sm:w-[10.5rem]" />
          </label>
          <span aria-hidden className="text-ink-dim">
            –
          </span>
          <label className="min-w-0 flex-1 sm:flex-none">
            <span className="sr-only">ဆုံးမယ့်ရက်</span>
            <input type="date" name="to" defaultValue={to} required className="num h-11 w-full rounded-xl bg-white px-2.5 text-[16px] outline-none ring-1 ring-black/10 focus:ring-2 focus:ring-pink-400 sm:w-[10.5rem]" />
          </label>
          <button type="submit" className="h-11 shrink-0 whitespace-nowrap rounded-xl px-4 text-[14px] font-semibold ring-1 ring-black/10 hover:bg-[#f4f1f2]">
            ပြမယ်
          </button>
        </form>
      </DocBar>
      <div className={`flex justify-center px-3 pb-12 print:p-0 ${roll ? "pt-6" : "pt-8"}`}>
        <div className={`sheet sheet-${paper}`}>
          <PaperFrame kind={roll ? "roll" : (paper as "a4" | "a5")} width={css.width}>
            <StatementDoc s={s} paper={paper} />
          </PaperFrame>
        </div>
      </div>
    </>
  );
}
