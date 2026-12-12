import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PaperFrame } from "@/app/_components/print/paper-frame";
import { PAPER_CSS } from "@/app/_components/print/print-doc";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { requireShop } from "@/lib/session";
import { PAPER_INFO } from "@/lib/shop-settings";
import { getTicketPrint, type TicketPrint } from "@/lib/ticket-print-data";
import { DocBar } from "../../_components/doc-bar";

export const metadata: Metadata = { title: "Queue Ticket — EasyPOS" };

const T_PAPERS = ["80", "58"] as const;
type TPaper = (typeof T_PAPERS)[number];

/* A queue number slip for the customer: ?paper=80|58 (default 80), ?auto=1
   prints once fonts are ready. Any signed-in shop user may print it. */
export default function TicketPrintPage({ params, searchParams }: PageProps<"/app/print/ticket/[id]">) {
  return (
    <main className="pf-desk min-h-svh print:bg-white">
      <Suspense
        fallback={
          <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="mx-auto max-w-[420px] space-y-3 px-4 py-6">
            <Skeleton className="h-12 w-full rounded-2xl" />
            <Skeleton className="h-11 w-full rounded-2xl" />
            <Skeleton className="mx-auto h-[380px] w-[300px] rounded-lg" />
          </div>
        }
      >
        <TicketBody params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function TicketBody({ params, searchParams }: { params: PageProps<"/app/print/ticket/[id]">["params"]; searchParams: PageProps<"/app/print/ticket/[id]">["searchParams"] }) {
  const [{ shop }, { id }, sp] = await Promise.all([requireShop(), params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const t = await getTicketPrint(shop, id);
  if (!t) notFound();
  const raw = Array.isArray(sp.paper) ? sp.paper[0] : sp.paper;
  const paper: TPaper = raw === "58" ? "58" : "80";
  const css = PAPER_CSS[paper];
  const auto = (Array.isArray(sp.auto) ? sp.auto[0] : sp.auto) === "1";

  return (
    <>
      <style>{`${css.page}
@media print { html, body { background: #fff !important; } }`}</style>
      <DocBar papers={T_PAPERS.map((p) => ({ key: p, ...PAPER_INFO[p], href: `/app/print/ticket/${id}?paper=${p}`, on: p === paper }))} auto={auto} roll />
      <div className="flex justify-center px-3 pb-12 pt-6 print:p-0">
        <PaperFrame kind="roll" width={css.width}>
          <TicketSlip t={t} narrow={paper === "58"} />
        </PaperFrame>
      </div>
    </>
  );
}

const EXACT: CSSProperties = { WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" };
const fmtAt = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Yangon", day: "2-digit", month: "2-digit", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });

function TicketSlip({ t, narrow }: { t: TicketPrint; narrow: boolean }) {
  return (
    <div className="text-black" style={{ fontSize: narrow ? 11 : 12.5, lineHeight: 1.55, ...EXACT }}>
      <p className="break-words text-center font-extrabold leading-[1.5]" style={{ fontSize: narrow ? 15 : 18 }}>
        {t.shop}
      </p>
      <p className="mt-1.5 bg-black py-0.5 text-center font-bold text-white">တန်းစီ နံပါတ် · Queue No.</p>

      <p className="num text-center font-black leading-[1.15]" style={{ fontSize: narrow ? 56 : 76 }}>
        {t.number}
      </p>
      {t.who ? (
        <p className="break-words text-center font-bold leading-[1.5]" style={{ fontSize: narrow ? 13.5 : 16 }}>
          {t.who}
        </p>
      ) : null}
      {t.phone ? <p className="num text-center">{t.phone}</p> : null}

      <div className="mt-2 border-y border-dashed border-black py-1">
        <div className="flex justify-between gap-2">
          <span className="shrink-0">အချိန်</span>
          <span className="num text-right">{fmtAt(t.at)}</span>
        </div>
        {t.status === "waiting" ? (
          <div className="flex justify-between gap-2 font-bold">
            <span className="shrink-0">ရှေ့မှာ စောင့်နေ</span>
            <span className="num text-right">{t.ahead} ယောက်</span>
          </div>
        ) : null}
        {t.minutes ? (
          <div className="flex justify-between gap-2">
            <span className="shrink-0">ကြာမယ့်အချိန်</span>
            <span className="num text-right">~{t.minutes} မိနစ်</span>
          </div>
        ) : null}
      </div>

      <p className="mt-1.5 font-bold">ဝန်ဆောင်မှု</p>
      <ul className="divide-y divide-dashed divide-black/60 border-b-[1.5px] border-black">
        {t.lines.map((l, i) => (
          <li key={i} className="flex items-start justify-between gap-2 py-0.5">
            <span className="min-w-0 break-words">
              <span className="font-semibold">{l.name}</span>
              {l.staff ? <span className="block" style={{ fontSize: narrow ? 10 : 11 }}>ဝန်ထမ်း · {l.staff}</span> : null}
            </span>
            <span className="num shrink-0">×{l.qty}</span>
          </li>
        ))}
      </ul>

      {t.note ? (
        <p className="mt-1.5 whitespace-pre-line break-words border-l-2 border-black pl-1.5">
          <span className="font-semibold">မှတ်ချက် — </span>
          {t.note}
        </p>
      ) : null}

      <p className="mt-2 text-center font-semibold leading-[1.5]">နံပါတ် ခေါ်တဲ့အခါ ဒီ ticket ကို ပြပါ</p>
      <p className="mt-1 text-center" style={{ fontSize: narrow ? 9 : 10 }}>
        Powered by EasyPOS
      </p>
    </div>
  );
}
