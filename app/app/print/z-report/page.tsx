import type { Metadata } from "next";
import { Suspense } from "react";
import { PaperFrame } from "@/app/_components/print/paper-frame";
import { PAPER_CSS } from "@/app/_components/print/print-doc";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { addDays, todayYmd } from "@/lib/date-range";
import { has, requireShop } from "@/lib/session";
import { PAPER_INFO, receiptInfo } from "@/lib/shop-settings";
import { getZReport, isYmd } from "@/lib/z-report-data";
import { DocBar } from "../_components/doc-bar";
import { DayStepper } from "./day-stepper";
import { ZDocument } from "./z-doc";

export const metadata: Metadata = { title: "နေ့ချုပ် (Z-report) — EasyPOS" };

const Z_PAPERS = ["80", "58", "a4"] as const;
type ZPaper = (typeof Z_PAPERS)[number];
const isZPaper = (v: unknown): v is ZPaper => (Z_PAPERS as readonly unknown[]).includes(v);

/* Daily close for one Yangon day: ?date=YYYY-MM-DD (default today),
   ?paper=80|58|a4 (default: the shop's receipt paper; A5 shops get A4),
   ?auto=1 prints once fonts are ready. Needs the "reports" permission. */
export default function ZReportPage({ searchParams }: PageProps<"/app/print/z-report">) {
  return (
    <main className="pf-desk min-h-svh print:bg-white">
      <Suspense
        fallback={
          <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="mx-auto max-w-[420px] space-y-3 px-4 py-6">
            <Skeleton className="h-12 w-full rounded-2xl" />
            <Skeleton className="h-11 w-full rounded-2xl" />
            <Skeleton className="h-[720px] w-full rounded-lg" />
          </div>
        }
      >
        <ZBody searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function ZBody({ searchParams }: { searchParams: PageProps<"/app/print/z-report">["searchParams"] }) {
  const [{ shop, actor }, sp] = await Promise.all([requireShop({ perm: "reports" }), searchParams]);
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : sp[k]);
  const today = todayYmd();
  const asked = one("date");
  const day = isYmd(asked) && asked <= today ? asked : today;
  const info = receiptInfo(shop);
  const paper: ZPaper = isZPaper(one("paper")) ? (one("paper") as ZPaper) : info.paper === "58" || info.paper === "80" ? info.paper : "a4";
  const z = await getZReport(shop, day, { showCost: has(actor, "viewCost"), access: { owner: actor.kind === "owner", actorId: actor.id, refund: has(actor, "refund") } });

  const css = PAPER_CSS[paper];
  const thermal = paper !== "a4";
  const href = (p: ZPaper, d = day) => `/app/print/z-report?paper=${p}${d === today ? "" : `&date=${d}`}`;
  const prev = addDays(day, -1);
  const next = day < today ? addDays(day, 1) : null;

  return (
    <>
      <style>{`${css.page}
.sheet { font-size: ${css.font}; }
@media screen and (max-width: 820px) { .sheet-a4 { zoom: .95 } }
@media screen and (max-width: 700px) { .sheet-a4 { zoom: .85 } }
@media screen and (max-width: 520px) { .sheet-a4 { zoom: .65 } }
@media screen and (max-width: 420px) { .sheet-a4 { zoom: .47 } }
@media print { html, body { background: #fff !important; } .sheet { zoom: 1 !important; } }`}</style>
      <DocBar papers={Z_PAPERS.map((p) => ({ key: p, ...PAPER_INFO[p], href: href(p), on: p === paper }))} auto={one("auto") === "1"} roll={thermal}>
        <DayStepper day={day} prev={prev} next={next} today={today} hrefFor={{ prev: href(paper, prev), next: href(paper, next ?? day), base: `/app/print/z-report?paper=${paper}` }} />
      </DocBar>
      <div className={`flex justify-center px-3 pb-12 print:p-0 ${thermal ? "pt-6" : "pt-8"}`}>
        <div className={`sheet sheet-${paper}`}>
          <PaperFrame kind={thermal ? "roll" : "a4"} width={css.width}>
            <ZDocument z={z} paper={paper} meta={{ info, printedAt: new Date().toISOString(), printedBy: actor.name }} />
          </PaperFrame>
        </div>
      </div>
    </>
  );
}
