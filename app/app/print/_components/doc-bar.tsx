"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";

export type PaperOption = { key: string; label: string; hint: string; href: string; on: boolean };

/**
 * Screen-only toolbar above a printable page (Z-report, queue ticket): back,
 * an optional middle slot (date stepper), paper size, Print. With ?auto=1 it
 * prints once the Myanmar font has loaded.
 */
export function DocBar({ papers, auto, roll, children }: { papers: PaperOption[]; auto: boolean; roll: boolean; children?: ReactNode }) {
  const done = useRef(false);

  useEffect(() => {
    if (!auto || done.current) return;
    done.current = true;
    let gone = false;
    document.fonts.ready.then(() => !gone && setTimeout(() => window.print(), 150));
    return () => {
      gone = true;
    };
  }, [auto]);

  const current = papers.find((o) => o.on) ?? papers[0];

  return (
    <div className="sticky top-0 z-10 border-b border-black/[.06] bg-white/95 backdrop-blur print:hidden">
      <div className="mx-auto flex max-w-[1000px] flex-wrap items-center gap-2 px-3 py-2.5 sm:px-4">
        <button
          type="button"
          onClick={() => (window.history.length > 1 ? window.history.back() : window.close())}
          aria-label="နောက်သို့"
          className="inline-flex h-11 items-center gap-1.5 rounded-full px-3 text-[14px] font-semibold text-ink-dim hover:bg-[#f4f1f2]"
        >
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M15 6l-6 6 6 6" />
          </svg>
          <span className="max-sm:sr-only">နောက်သို့</span>
        </button>

        {children}

        <button type="button" onClick={() => window.print()} className="btn-primary ml-auto inline-flex h-11 items-center gap-2 rounded-full px-5 text-[14.5px] font-semibold">
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M7 8V3h10v5M7 17H5a2 2 0 01-2-2v-5a2 2 0 012-2h14a2 2 0 012 2v5a2 2 0 01-2 2h-2M7 14h10v7H7z" />
          </svg>
          Print
        </button>
      </div>

      <div className="mx-auto flex max-w-[1000px] flex-wrap items-center gap-x-3 gap-y-1.5 px-3 pb-2.5 sm:px-4">
        <nav aria-label="စက္ကူ အရွယ်" className="grid gap-1 rounded-2xl bg-[#f4f1f2] p-1 max-sm:w-full" style={{ gridTemplateColumns: `repeat(${papers.length}, minmax(0, 1fr))` }}>
          {papers.map((o) => (
            <Link
              key={o.key}
              href={o.href}
              replace
              scroll={false}
              aria-current={o.on ? "page" : undefined}
              title={o.hint}
              className={`grid h-11 place-items-center whitespace-nowrap rounded-xl px-3.5 text-[14px] font-semibold transition-colors ${o.on ? "bg-white text-[#141012] shadow-sm" : "text-ink-dim hover:text-pink-950"}`}
            >
              {o.label}
            </Link>
          ))}
        </nav>
        <p className="min-w-0 flex-1 text-[12.5px] leading-[1.6] text-ink-dim">
          {current.hint} — Print box မှာ စက္ကူ {current.label} ရွေးပါ{roll ? "၊ Margin ကို “None” ထားပါ" : ""}။
        </p>
        <Link href="/app/printer" className="inline-flex h-11 items-center whitespace-nowrap rounded-full px-3 text-[13px] font-semibold text-pink-700 hover:bg-pink-50">
          Printer မထွက်ရင် →
        </Link>
      </div>
    </div>
  );
}
