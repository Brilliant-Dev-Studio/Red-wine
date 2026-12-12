import type { Metadata } from "next";
import { Suspense } from "react";
import { LABEL_BASE_CSS, PriceLabel, STICKER_CSS, type PriceLabelData } from "@/app/_components/print/price-label";
import { Skeleton } from "@/app/_components/ui/skeleton";
import { getCatalog } from "@/lib/catalog-data";
import { isStickerSize, labelLines, parsePicks, type StickerSize } from "@/lib/labels";
import { requireShop } from "@/lib/session";
import { shopMoney } from "@/lib/shop-settings";
import { LabelsBar } from "./labels-bar";

export const metadata: Metadata = { title: "Label print — EasyPOS" };

/* Price / barcode stickers. Outside the (shop) group: no sidebar, only paper.
   ?items=itemId:sub:copies,… (see lib/labels.ts) &size=50x30|40x30|58|a4
   &price=0|1 &shop=0|1 &auto=1 (open the print dialog once fonts load).
   Roll sizes print one label per page; A4 prints 3×8 sheets. */
export default function LabelsPrintPage({ searchParams }: PageProps<"/app/print/labels">) {
  return (
    <main className="pf-desk min-h-svh print:bg-white">
      <Suspense
        fallback={
          <div aria-busy="true" aria-label="ဖွင့်နေပါတယ်" className="mx-auto max-w-[1000px] space-y-4 px-4 py-6">
            <Skeleton className="h-24 w-full rounded-2xl" />
            <div className="flex flex-wrap justify-center gap-4">
              {Array.from({ length: 8 }, (_, i) => (
                <Skeleton key={i} className="h-[113px] w-[189px] rounded-md" />
              ))}
            </div>
          </div>
        }
      >
        <Sheet searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

const PER_SHEET = 24;

async function Sheet({ searchParams }: { searchParams: PageProps<"/app/print/labels">["searchParams"] }) {
  const [{ shop }, sp] = await Promise.all([requireShop({ perm: "catalog" }), searchParams]);
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : sp[k]);
  const size: StickerSize = isStickerSize(one("size")) ? (one("size") as StickerSize) : "50x30";
  const showPrice = one("price") !== "0";
  const shopName = one("shop") === "1" ? shop.name : null;
  const m = shopMoney(shop);

  const picks = parsePicks(one("items"));
  const { rows } = picks.length ? await getCatalog(shop.id, "product") : { rows: [] };
  const byKey = new Map(labelLines(rows).map((l) => [l.key, l]));
  // Only lines that still exist in this shop's catalog (ids come from the URL).
  const valid = picks.flatMap((p) => {
    const l = byKey.get(`${p.itemId}:${p.sub}`);
    return l ? [{ ...p, data: { name: l.name, detail: l.detail, price: l.price, barcode: l.barcode } as PriceLabelData }] : [];
  });
  const labels = valid.flatMap((p) => Array.from({ length: p.copies }, () => p.data));
  const editHref = `/app/products/labels?items=${valid.map((p) => `${p.itemId}:${p.sub}:${p.copies}`).join(",")}&size=${size}&price=${showPrice ? 1 : 0}&shop=${shopName ? 1 : 0}`;
  const sheets = size === "a4" ? Array.from({ length: Math.ceil(labels.length / PER_SHEET) }, (_, i) => labels.slice(i * PER_SHEET, (i + 1) * PER_SHEET)) : [];

  const css = `${STICKER_CSS[size].page}
.lbl-root { ${STICKER_CSS[size].vars} }
${LABEL_BASE_CSS}
/* screen: stickers on their backing paper, like the real roll / sheet */
.lbl-roll { display: grid; grid-template-columns: repeat(auto-fill, var(--pl-w)); justify-content: center; gap: 5mm 6mm; max-width: 1000px; margin: 0 auto; }
.lbl-roll .pl { border-radius: 1.8mm; box-shadow: 0 0 0 .25mm rgba(0,0,0,.06), 0 3px 10px -2px rgba(20,16,18,.22); }
.lbl-58 { display: flex; flex-direction: column; align-items: center; gap: 0; }
.lbl-58 .liner { width: 58mm; background: #f7f3ee; padding: 2.5mm 5mm; border-radius: 1.5mm 1.5mm 0 0; box-shadow: 0 4px 14px -4px rgba(20,16,18,.28); display: flex; flex-direction: column; gap: 2.5mm; }
.lbl-58 .pl { border-radius: 1.6mm; box-shadow: 0 0 0 .25mm rgba(0,0,0,.08), 0 1px 3px rgba(20,16,18,.12); }
.lbl-58 .tear { width: 58mm; height: 3mm; background: linear-gradient(-45deg, transparent 1.5mm, #f7f3ee 0) 0 0 / 3mm 3mm repeat-x, linear-gradient(45deg, transparent 1.5mm, #f7f3ee 0) 0 0 / 3mm 3mm repeat-x; }
.a4-sheet { box-sizing: border-box; width: 210mm; height: 297mm; padding-top: .5mm; display: grid; grid-template-columns: repeat(3, 70mm); grid-auto-rows: 37mm; align-content: start; background: #fff; box-shadow: 0 8px 24px rgba(20,16,18,.2); margin: 0 auto 24px; }
.a4-sheet .pl { outline: 1px dashed rgba(0,0,0,.14); outline-offset: -1px; }
@media screen and (max-width: 860px) { .a4-sheet { zoom: .7 } }
@media screen and (max-width: 600px) { .a4-sheet { zoom: .45 } .lbl-roll { zoom: .9 } }
@media print {
  html, body { background: #fff !important; }
  .lbl-root { padding: 0 !important; }
  .lbl-roll { display: block; zoom: 1; }
  .lbl-roll .pl, .lbl-58 .pl { box-shadow: none; border-radius: 0; }
  .lbl-root:not(.lbl-58-root) .lbl-roll .pl:not(:last-child) { break-after: page; }
  .lbl-58 .liner { width: 48mm; padding: 0; gap: 0; background: none; box-shadow: none; border-radius: 0; }
  .lbl-58 .pl:not(:last-child) { border-bottom: .3mm dashed #000; }
  .lbl-58 .tear { display: none; }
  .a4-sheet { zoom: 1; margin: 0; box-shadow: none; }
  .a4-sheet:not(:last-child) { break-after: page; }
  .a4-sheet .pl { outline: 0; }
}`

  return (
    <>
      <style>{css}</style>
      <LabelsBar size={size} count={labels.length} sheets={sheets.length} editHref={editHref} auto={one("auto") === "1"} />
      <div className={`lbl-root ${size === "58" ? "lbl-58-root" : ""} px-3 pb-12 pt-6`}>
        {!labels.length ? (
          <p className="mx-auto max-w-[420px] rounded-3xl bg-white px-5 py-8 text-center text-[14px] leading-[1.6] text-ink-dim print:hidden">ထုတ်စရာ label မရှိပါ။ ပစ္စည်း ပြန်ရွေးပါ။</p>
        ) : size === "a4" ? (
          sheets.map((s, i) => (
            <div key={i} className="a4-sheet">
              {s.map((d, j) => (
                <PriceLabel key={j} data={d} shop={shopName} showPrice={showPrice} m={m} />
              ))}
            </div>
          ))
        ) : size === "58" ? (
          <div className="lbl-58">
            <div className="liner">
              {labels.map((d, i) => (
                <PriceLabel key={i} data={d} shop={shopName} showPrice={showPrice} m={m} />
              ))}
            </div>
            <div className="tear" aria-hidden />
          </div>
        ) : (
          <div className="lbl-roll">
            {labels.map((d, i) => (
              <PriceLabel key={i} data={d} shop={shopName} showPrice={showPrice} m={m} />
            ))}
          </div>
        )}
      </div>
    </>
  );
}
