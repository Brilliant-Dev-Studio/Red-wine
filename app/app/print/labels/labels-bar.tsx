"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { STICKER_INFO, STICKER_SIZES, type StickerSize } from "@/lib/labels";

/** Screen-only toolbar above the stickers: back to the picker, label size, print. */
export function LabelsBar({ size, count, sheets, editHref, auto }: { size: StickerSize; count: number; sheets: number; editHref: string; auto: boolean }) {
  const done = useRef(false);
  const path = usePathname();
  const sp = useSearchParams();

  // ?auto=1: print once the Myanmar font has loaded, or the first copy comes out in a fallback font.
  useEffect(() => {
    if (!auto || done.current || !count) return;
    done.current = true;
    let gone = false;
    document.fonts.ready.then(() => !gone && setTimeout(() => window.print(), 150));
    return () => {
      gone = true;
    };
  }, [auto, count]);

  const sizeHref = (s: StickerSize) => {
    const q = new URLSearchParams(sp.toString());
    q.set("size", s);
    q.delete("auto");
    return `${path}?${q.toString().replace(/%3A/gi, ":").replace(/%2C/gi, ",")}`;
  };
  const tip =
    size === "a4"
      ? `A4 စာရွက် ${sheets} ရွက် — Print box မှာ Paper A4၊ Margin “None”၊ Scale 100% ထားပါ။`
      : size === "58"
        ? "Print box မှာ စက္ကူ 58mm ရွေးပြီး Margin ကို “None” ထားပါ။"
        : `Print box မှာ စက္ကူ ${STICKER_INFO[size].label}mm ရွေး (မရှိရင် printer setting မှာ ထည့်)၊ Margin “None” ထားပါ။`;

  return (
    <div className="sticky top-0 z-10 border-b border-black/[.06] bg-white/95 shadow-[0_10px_30px_-24px_rgba(20,16,18,.45)] backdrop-blur print:hidden">
      <div className="mx-auto max-w-[1040px] px-3 py-3 sm:px-5">
        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href={editHref}
            aria-label="ပြန်ပြင်မယ်"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-dim ring-1 ring-black/[.08] hover:bg-[#f4f1f2] sm:w-auto sm:gap-1.5 sm:px-3.5 sm:[display:inline-flex]"
          >
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M15 6l-6 6 6 6" />
            </svg>
            <span className="hidden whitespace-nowrap text-[14px] font-semibold sm:inline">ပြန်ပြင်မယ်</span>
          </Link>
          <span className="hidden h-11 w-11 shrink-0 place-items-center rounded-2xl bg-pink-50 text-pink-700 sm:grid" aria-hidden>
            <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 7V5a2 2 0 012-2h2M17 3h2a2 2 0 012 2v2M21 17v2a2 2 0 01-2 2h-2M7 21H5a2 2 0 01-2-2v-2M7 8v8M10 8v8M13 8v8M17 8v8" />
            </svg>
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[16px] font-semibold leading-[1.5] sm:text-[17px]">Label Print</h1>
            <p className="truncate text-[12.5px] leading-[1.5] text-ink-dim">
              <span className="num font-bold text-pink-950">{count}</span> ခု · <span className="num">{STICKER_INFO[size].label}</span>
              {size === "a4" ? (
                <>
                  {" "}
                  · A4 <span className="num">{sheets}</span> ရွက်
                </>
              ) : null}
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={!count}
            className="btn-primary inline-flex h-12 shrink-0 items-center gap-2 rounded-full px-5 text-[15px] font-semibold disabled:cursor-not-allowed disabled:opacity-50 sm:px-6"
          >
            <svg viewBox="0 0 24 24" className="h-[19px] w-[19px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M7 8V3h10v5M7 17H5a2 2 0 01-2-2v-5a2 2 0 012-2h14a2 2 0 012 2v5a2 2 0 01-2 2h-2M7 14h10v7H7z" />
            </svg>
            Print
          </button>
        </div>

        <div className="mt-3 flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-4">
          <nav aria-label="Label အရွယ်" className="grid grid-cols-4 gap-1 rounded-2xl bg-[#f4f1f2] p-1 lg:w-[420px] lg:shrink-0">
            {STICKER_SIZES.map((s) => (
              <Link
                key={s}
                href={sizeHref(s)}
                replace
                scroll={false}
                aria-current={s === size ? "page" : undefined}
                title={STICKER_INFO[s].hint}
                className={`flex min-h-11 flex-col items-center justify-center rounded-xl px-1.5 py-1 text-center transition-colors ${s === size ? "bg-white text-[#141012] shadow-sm" : "text-ink-dim hover:text-pink-950"}`}
              >
                <span className="num whitespace-nowrap text-[14px] font-semibold leading-[1.4]">{STICKER_INFO[s].label}</span>
                <span className="hidden whitespace-nowrap text-[11px] leading-[1.5] text-ink-dim sm:block">{s === "a4" ? "စာရွက်" : s === "58" ? "Roll" : "Sticker"}</span>
              </Link>
            ))}
          </nav>
          <p className="flex min-w-0 flex-1 items-start gap-2 rounded-2xl bg-sky-50 px-3 py-2 text-[12.5px] leading-[1.6] text-sky-900">
            <svg viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <circle cx="12" cy="12" r="9" />
              <path d="M12 11v5M12 8h.01" />
            </svg>
            <span>{tip}</span>
          </p>
        </div>
      </div>
    </div>
  );
}
