import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense, type CSSProperties } from "react";
import { PaperFrame } from "@/app/_components/print/paper-frame";
import { PAPER_CSS } from "@/app/_components/print/print-doc";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { money } from "@/lib/currency";
import { has, requireShop } from "@/lib/session";
import { receiptInfo } from "@/lib/shop-settings";
import { getTransfer } from "@/lib/transfers-data";
import { DocBar } from "../../_components/doc-bar";

export const metadata: Metadata = { title: "ပစ္စည်း လွှဲစာ — EasyPOS" };

/* A4 transfer slip that travels with the goods: what was sent, a column to
   tick what arrived, and three signatures. Black on white so it photocopies. */
export default function TransferPrintPage({ params, searchParams }: PageProps<"/app/print/transfer/[id]">) {
  return (
    <main className="pf-desk min-h-svh print:bg-white">
      <Suspense
        fallback={
          <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="mx-auto max-w-[860px] space-y-3 px-4 py-6">
            <Skeleton className="h-12 w-full rounded-2xl" />
            <Skeleton className="h-[1100px] w-full rounded-lg" />
          </div>
        }
      >
        <Slip params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

const EXACT: CSSProperties = { WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" };
const cell = "border border-[#8a8a8a] px-[2mm] py-[1.2mm]";
const th = `${cell} bg-[#e4e4e7] font-bold`;
const fmtAt = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Yangon", day: "2-digit", month: "2-digit", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });
const STATUS = { sent: "လမ်းမှာ", received: "လက်ခံပြီး", cancelled: "ပယ်ဖျက်" } as const;

async function Slip({ params, searchParams }: Pick<PageProps<"/app/print/transfer/[id]">, "params" | "searchParams">) {
  const [{ shop, actor }, { id }, sp] = await Promise.all([requireShop({ perm: "inventory" }), params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const t = await getTransfer(shop.id, id);
  if (!t) notFound();
  const info = receiptInfo(shop);
  const m = money(info.currency);
  const showCost = has(actor, "viewCost");
  const css = PAPER_CSS.a4;
  const no = `#${String(t.no).padStart(4, "0")}`;
  const done = t.status === "received";

  return (
    <>
      <style>{`${css.page}
.sheet { font-size: 12px; }
@media screen and (max-width: 820px) { .sheet-a4 { zoom: .95 } }
@media screen and (max-width: 700px) { .sheet-a4 { zoom: .85 } }
@media screen and (max-width: 520px) { .sheet-a4 { zoom: .65 } }
@media screen and (max-width: 420px) { .sheet-a4 { zoom: .47 } }
@media print { html, body { background: #fff !important; } .sheet { zoom: 1 !important; } }`}</style>
      <DocBar papers={[{ key: "a4", label: "A4", hint: "ပစ္စည်းနဲ့ အတူ ထည့်ပေးလိုက်ပါ", href: `/app/print/transfer/${t.id}`, on: true }]} auto={sp.auto === "1"} roll={false}>
        <p className="min-w-0 truncate text-[14px] font-semibold leading-normal">ပစ္စည်း လွှဲစာ {no}</p>
      </DocBar>
      <div className="flex justify-center px-3 pb-12 pt-8 print:p-0">
        <div className="sheet sheet-a4">
          <PaperFrame kind="a4" width={css.width}>
            <div className="text-black" style={{ lineHeight: 1.6 }}>
              <div className="flex items-start justify-between gap-4 border-b-2 border-black pb-[3mm]">
                <div>
                  <p className="text-[20px] font-bold">ပစ္စည်း လွှဲစာ</p>
                  <p className="text-[12px]">{info.name}</p>
                </div>
                <div className="text-right">
                  <p className="text-[18px] font-bold">{no}</p>
                  <p className="text-[11px]">{STATUS[t.status]}</p>
                </div>
              </div>

              <table className="mt-[4mm] w-full border-collapse" style={EXACT}>
                <tbody>
                  <tr>
                    <th className={`${th} w-[22%] text-left`}>ပို့တဲ့ဆိုင်</th>
                    <td className={cell}>{t.fromName}</td>
                    <th className={`${th} w-[22%] text-left`}>လက်ခံမယ့်ဆိုင်</th>
                    <td className={cell}>{t.toName}</td>
                  </tr>
                  <tr>
                    <th className={`${th} text-left`}>ပို့ချိန်</th>
                    <td className={cell}>{fmtAt(t.sentAt)}</td>
                    <th className={`${th} text-left`}>ပို့သူ</th>
                    <td className={cell}>{t.sentBy}</td>
                  </tr>
                  {t.receivedAt ? (
                    <tr>
                      <th className={`${th} text-left`}>လက်ခံချိန်</th>
                      <td className={cell}>{fmtAt(t.receivedAt)}</td>
                      <th className={`${th} text-left`}>လက်ခံသူ</th>
                      <td className={cell}>{t.receivedBy}</td>
                    </tr>
                  ) : null}
                  {t.note ? (
                    <tr>
                      <th className={`${th} text-left`}>မှတ်ချက်</th>
                      <td className={cell} colSpan={3}>
                        {t.note}
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>

              <table className="mt-[5mm] w-full border-collapse" style={EXACT}>
                <thead>
                  <tr>
                    <th className={`${th} w-[7%]`}>စဉ်</th>
                    <th className={`${th} text-left`}>ပစ္စည်း</th>
                    <th className={`${th} w-[11%]`}>ယူနစ်</th>
                    <th className={`${th} w-[11%]`}>ပို့</th>
                    <th className={`${th} w-[13%]`}>ရောက်</th>
                    {showCost ? <th className={`${th} w-[16%]`}>တန်ဖိုး</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {t.lines.map((l, i) => (
                    <tr key={l.id} style={{ breakInside: "avoid" }}>
                      <td className={`${cell} text-center`}>{i + 1}</td>
                      <td className={cell}>
                        {l.name}
                        {l.variant ? ` (${l.variant})` : ""}
                        {l.barcode ? <span className="block text-[10px] text-[#555]">{l.barcode}</span> : null}
                      </td>
                      <td className={`${cell} text-center`}>{l.unit}</td>
                      <td className={`${cell} text-right font-bold`}>{l.qty}</td>
                      <td className={`${cell} text-right`}>{done ? l.receivedQty : ""}</td>
                      {showCost ? <td className={`${cell} text-right`}>{m.fmt(l.qty * l.unitCost)}</td> : null}
                    </tr>
                  ))}
                  <tr style={EXACT}>
                    <td className={`${th} text-right`} colSpan={3}>
                      စုစုပေါင်း
                    </td>
                    <td className={`${th} text-right`}>{t.totalQty}</td>
                    <td className={`${th} text-right`}>{done ? t.lines.reduce((n, l) => n + (l.receivedQty ?? 0), 0) : ""}</td>
                    {showCost ? <td className={`${th} text-right`}>{m.fmt(t.totalCost)}</td> : null}
                  </tr>
                </tbody>
              </table>

              <div className="mt-[16mm] grid grid-cols-3 gap-[8mm] text-center text-[11.5px]" style={{ breakInside: "avoid" }}>
                {["ပို့သူ", "သယ်ဆောင်သူ", "လက်ခံသူ"].map((r) => (
                  <div key={r}>
                    <div className="h-[14mm] border-b border-black" />
                    <p className="mt-[1.5mm] font-semibold">{r}</p>
                    <p className="text-[10px] text-[#555]">အမည် / လက်မှတ် / ရက်စွဲ</p>
                  </div>
                ))}
              </div>
              <p className="mt-[8mm] text-[10px] text-[#666]">
                ထုတ်ချိန် {fmtAt(new Date().toISOString())} · {actor.name} · EasyPOS
              </p>
            </div>
          </PaperFrame>
        </div>
      </div>
    </>
  );
}
