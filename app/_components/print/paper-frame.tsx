import type { ReactNode } from "react";

/*
 * Makes the on-screen preview look like the thing that comes out of the
 * printer: a thermal roll feeding out of a slot with torn edges, or a sheet
 * of A4/A5 lying on the desk (labels get their sticker look from .label-*). All of it is
 * screen-only (see .pf-* in globals.css); the printed copy stays plain.
 */

export type FrameKind = "roll" | "a4" | "a5";

export function PaperFrame({ kind, width, children, feed = true }: { kind: FrameKind; width: string; children: ReactNode; feed?: boolean }) {
  if (kind === "roll")
    return (
      <div className="pf-roll" style={{ width: `calc(${width} + 6mm)` }}>
        <div className="pf-slot print:hidden" aria-hidden />
        <div className="pf-mouth">
          <div className={feed ? "pf-feed" : ""}>
            <div data-shot className="paper pf-ink px-[3mm] pb-[3mm] pt-[4mm] print:p-0">
              <div style={{ width }}>{children}</div>
            </div>
            <div className="zigzag h-2.5 print:hidden" aria-hidden />
          </div>
        </div>
      </div>
    );

  return (
    <div data-shot className={`pf-sheet pf-${kind}`} style={{ width: `calc(${width} + 20mm)` }}>
      <div className="p-[10mm] print:p-0">
        <div style={{ width }}>{children}</div>
      </div>
    </div>
  );
}
