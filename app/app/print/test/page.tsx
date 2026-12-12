import type { Metadata } from "next";
import { Suspense } from "react";
import { PaperFrame } from "@/app/_components/print/paper-frame";
import { PAPER_CSS } from "@/app/_components/print/print-doc";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { requireShop } from "@/lib/session";
import { PAPER_INFO, shopMoney } from "@/lib/shop-settings";
import { DocBar } from "../_components/doc-bar";

export const metadata: Metadata = { title: "Test Print — EasyPOS" };

const T_PAPERS = ["80", "58", "a4"] as const;
type TPaper = (typeof T_PAPERS)[number];

/* Printer test page from /app/printer: edge marks (is the width right?),
   Myanmar text at three sizes, digits and a black bar (is it dark enough?).
   ?paper=80|58|a4 (default 80), ?auto=1 opens the print dialog. */
export default function TestPrintPage({ searchParams }: PageProps<"/app/print/test">) {
  return (
    <main className="pf-desk min-h-svh print:bg-white">
      <Suspense
        fallback={
          <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="mx-auto max-w-[420px] space-y-3 px-4 py-6">
            <Skeleton className="h-12 w-full rounded-2xl" />
            <Skeleton className="h-11 w-full rounded-2xl" />
            <Skeleton className="h-[520px] w-full rounded-lg" />
          </div>
        }
      >
        <Body searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Body({ searchParams }: { searchParams: PageProps<"/app/print/test">["searchParams"] }) {
  const [{ shop, actor }, sp] = await Promise.all([requireShop(), searchParams]);
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : sp[k]);
  const m = shopMoney(shop);
  const raw = one("paper");
  const paper: TPaper = raw === "58" || raw === "a4" ? raw : "80";
  const css = PAPER_CSS[paper];
  const thermal = paper !== "a4";
  const at = new Date().toLocaleString("en-GB", { timeZone: "Asia/Yangon", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

  return (
    <>
      <style>{`${css.page}
.sheet { font-size: ${css.font}; }
@media screen and (max-width: 820px) { .sheet-a4 { zoom: .85 } }
@media screen and (max-width: 520px) { .sheet-a4 { zoom: .5 } }
@media print { html, body { background: #fff !important; } .sheet { zoom: 1 !important; } }`}</style>
      <DocBar papers={T_PAPERS.map((p) => ({ key: p, ...PAPER_INFO[p], href: `/app/print/test?paper=${p}`, on: p === paper }))} auto={one("auto") === "1"} roll={thermal} />
      <div className={`flex justify-center px-3 pb-12 print:p-0 ${thermal ? "pt-6" : "pt-8"}`}>
        <div className={`sheet sheet-${paper}`}>
          <PaperFrame kind={thermal ? "roll" : "a4"} width={css.width}>
            <div className="text-[#000]" style={{ lineHeight: 1.6 }}>
              {/* edge marks: both must be on the paper */}
              <div className="flex items-stretch justify-between border-x-[3px] border-black px-1 py-1 text-[0.85em] font-bold">
                <span>◀ ဘယ်</span>
                <span>ညာ ▶</span>
              </div>
              <div className="mt-[3mm] text-center">
                <p className="text-[1.35em] font-bold leading-[1.5]">{shop.name}</p>
                <p className="mt-0.5 text-[1.1em] font-bold tracking-wide">TEST PRINT</p>
                <p className="text-[0.9em]">Printer စမ်းသပ်ချက် · {PAPER_INFO[paper].label}</p>
              </div>
              <hr className="my-[3mm] border-dashed border-black" />
              <p className="text-[0.85em]">မြန်မာစာ အသေး — ငွေသား ၁၂,၅၀၀ {m.unit} ပေးချေပြီးပါပြီ။</p>
              <p>မြန်မာစာ ပုံမှန် — ကျေးဇူးတင်ပါတယ်။ နောက်လည်း လာခဲ့ပါဦးနော်။</p>
              <p className="text-[1.3em] font-bold leading-[1.5]">မင်္ဂလာပါ ✓</p>
              <hr className="my-[3mm] border-dashed border-black" />
              <div className="flex justify-between font-semibold">
                <span>0123456789</span>
                <span>၀၁၂၃၄၅၆၇၈၉</span>
              </div>
              <div className="mt-[2mm] flex justify-between">
                <span>စုစုပေါင်း</span>
                <span className="font-bold">{m.amt(m.of(1234500))}</span>
              </div>
              {/* darkness: solid black and a grey that thermal heads dither */}
              <div className="mt-[3mm] grid grid-cols-2 gap-[2mm]">
                <div className="h-[6mm] bg-black" style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }} />
                <div className="h-[6mm] bg-[#777]" style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }} />
              </div>
              <hr className="my-[3mm] border-dashed border-black" />
              <ul className="space-y-[1mm] text-[0.85em]">
                <li>✓ ဘယ်/ညာ မျဉ်း နှစ်ကြောင်းလုံး မြင်ရ → အကျယ် မှန်တယ်</li>
                <li>✓ မြန်မာစာ သေချာ ဖတ်ရ → driver မှန်တယ်</li>
                <li>✓ အမည်းတုံး မည်းနက် → မှင်/အပူ လုံလောက်တယ်</li>
              </ul>
              <p className="mt-[3mm] text-center text-[0.8em]">
                {at} · {actor.name}
              </p>
              <div className="mt-[2mm] flex items-stretch justify-between border-x-[3px] border-black px-1 py-1 text-[0.85em] font-bold">
                <span>◀</span>
                <span>အဆုံး</span>
                <span>▶</span>
              </div>
            </div>
          </PaperFrame>
        </div>
      </div>
    </>
  );
}
