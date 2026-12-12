import { encodeBarcode, type Barcode } from "@/lib/barcode";
import type { Money } from "@/lib/currency";
import type { StickerSize } from "@/lib/labels";

/*
 * One price / barcode sticker, sized in mm for the label printer. Used by the
 * print page and the live preview in the label picker. Black on white only:
 * label printers are thermal and print no colour.
 */

export type PriceLabelData = { name: string; detail: string; price: number; barcode: string | null };

/** Page + label CSS for a size. Every size shares the `.pl` rules below. */
export const STICKER_CSS: Record<StickerSize, { page: string; vars: string }> = {
  "50x30": { page: "@page { size: 50mm 30mm; margin: 0 }", vars: "--pl-w:50mm;--pl-h:30mm;--pl-pad:1.5mm 2mm;--pl-shop:6pt;--pl-name:7.5pt;--pl-code:6.5pt;--pl-price:10pt;--pl-big:16pt" },
  "40x30": { page: "@page { size: 40mm 30mm; margin: 0 }", vars: "--pl-w:40mm;--pl-h:30mm;--pl-pad:1.2mm 1.5mm;--pl-shop:5.5pt;--pl-name:7pt;--pl-code:6pt;--pl-price:9pt;--pl-big:14pt" },
  "58": { page: "@page { margin: 0 }", vars: "--pl-w:48mm;--pl-h:30mm;--pl-pad:1.5mm 0.5mm;--pl-shop:6pt;--pl-name:7.5pt;--pl-code:6.5pt;--pl-price:10pt;--pl-big:16pt" },
  a4: { page: "@page { size: A4; margin: 0 }", vars: "--pl-w:70mm;--pl-h:37mm;--pl-pad:2.5mm 4mm;--pl-shop:7pt;--pl-name:9pt;--pl-code:8pt;--pl-price:12pt;--pl-big:20pt" },
};

export const LABEL_BASE_CSS = `
.pl { box-sizing: border-box; width: var(--pl-w); height: var(--pl-h); padding: var(--pl-pad); display: flex; flex-direction: column; overflow: hidden; background: #fff; color: #000; break-inside: avoid; }
.pl-shop { font-size: var(--pl-shop); font-weight: 600; line-height: 1.5; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pl-name { font-size: var(--pl-name); font-weight: 600; line-height: 1.5; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
.pl-name small { font-size: 1em; font-weight: 400; }
.pl-bc { position: relative; flex: 1 1 0; min-height: 6mm; margin-top: .6mm; }
.pl-bc svg { position: absolute; inset: 0; margin: 0 auto; height: 100%; }
.pl-foot { display: flex; align-items: baseline; justify-content: space-between; gap: 1mm; line-height: 1.35; }
.pl-code { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: var(--pl-code); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pl-foot.solo { justify-content: center; }
.pl-price { font-size: var(--pl-price); font-weight: 800; white-space: nowrap; font-variant-numeric: tabular-nums; }
.pl-price small { font-size: .7em; font-weight: 600; margin-left: .3em; }
.pl-big { margin-top: auto; font-size: var(--pl-big); font-weight: 800; line-height: 1.3; white-space: nowrap; font-variant-numeric: tabular-nums; }
.pl-big small { font-size: .55em; font-weight: 600; margin-left: .3em; }
.pl-none { margin-top: auto; font-size: var(--pl-code); }
`;

/** Bars as crisp rects; the SVG is never wider than 0.5mm per module so short codes stay a normal size. */
export function BarcodeSvg({ code }: { code: Barcode }) {
  return (
    <svg
      viewBox={`0 0 ${code.width} 100`}
      preserveAspectRatio="none"
      shapeRendering="crispEdges"
      style={{ width: `min(100%, ${(code.width * 0.5).toFixed(1)}mm)` }}
      role="img"
      aria-label={`Barcode ${code.text}`}
    >
      <rect width={code.width} height="100" fill="#fff" />
      {code.bars.map((b) => (
        <rect key={b.x} x={b.x} width={b.w} height="100" fill="#000" />
      ))}
    </svg>
  );
}

export function PriceLabel({ data, shop, showPrice, m }: { data: PriceLabelData; shop: string | null; showPrice: boolean; m: Money }) {
  const code = encodeBarcode(data.barcode);
  const price = (cls: string) => (
    <span className={cls}>
      {m.fmt(data.price)}
      <small>{m.unit}</small>
    </span>
  );
  return (
    <div className="pl">
      {shop ? <div className="pl-shop">{shop}</div> : null}
      <div className="pl-name">
        {data.name}
        {data.detail ? <small> · {data.detail}</small> : null}
      </div>
      {code ? (
        <>
          <div className="pl-bc">
            <BarcodeSvg code={code} />
          </div>
          <div className={`pl-foot ${showPrice ? "" : "solo"}`}>
            <span className="pl-code">{code.text}</span>
            {showPrice ? price("pl-price") : null}
          </div>
        </>
      ) : showPrice ? (
        price("pl-big")
      ) : (
        <span className="pl-none">&nbsp;</span>
      )}
    </div>
  );
}
