"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Spinner } from "@/app/_components/ui/spinner";
import { findPaper, savePdf, savePng } from "@/lib/save-doc";
import { LABEL_INFO, LABEL_SIZES, PAPER_INFO, PAPERS, type LabelSize, type Paper } from "@/lib/shop-settings";

type Props = { id: string; paper: Paper; auto: boolean; tendered: number | null; save?: "png" | "pdf" | null; fileName?: string } & ({ doc: "receipt"; size?: never } | { doc: "label"; size: LabelSize });

/** Screen-only toolbar above the paper: back, receipt / label, paper size, print. */
export function PrintBar({ id, paper, auto, tendered, doc, size, save = null, fileName = "receipt" }: Props) {
  const done = useRef(false);
  const saved = useRef(false);
  const [busy, setBusy] = useState<"png" | "pdf" | null>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  const run = async (kind: "png" | "pdf") => {
    const node = findPaper();
    if (!node || busy) return;
    setBusy(kind);
    setNote(null);
    try {
      await (kind === "png" ? savePng : savePdf)(node, `${fileName}-${paper}`);
      setNote({ ok: true, text: kind === "png" ? "ပုံ သိမ်းပြီး ✓" : "PDF သိမ်းပြီး ✓" });
    } catch {
      setNote({ ok: false, text: "မသိမ်းနိုင်ပါ — ထပ်စမ်းပါ" });
    } finally {
      setBusy(null);
    }
  };

  // Opened from the orders list with ?save=png|pdf: save once the paper has fed out.
  useEffect(() => {
    if (!save || saved.current) return;
    saved.current = true;
    const t = setTimeout(() => void run(save), 1400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [save]);

  // Opened from the till with ?auto=1: print once the Myanmar font has loaded,
  // otherwise the first copy can come out in a fallback font.
  useEffect(() => {
    if (!auto || done.current) return;
    done.current = true;
    let gone = false;
    document.fonts.ready.then(() => !gone && setTimeout(() => window.print(), 150));
    return () => {
      gone = true;
    };
  }, [auto]);

  const base = `/app/print/${id}`;
  const receiptHref = (p: Paper) => `${base}?paper=${p}${tendered ? `&tendered=${tendered}` : ""}`;
  const labelHref = (s: LabelSize) => `${base}?doc=label&size=${s}`;
  const options: { key: string; label: string; hint: string; href: string; on: boolean }[] =
    doc === "label"
      ? LABEL_SIZES.map((s) => ({ key: s, ...LABEL_INFO[s], href: labelHref(s), on: s === size }))
      : PAPERS.map((p) => ({ key: p, ...PAPER_INFO[p], href: receiptHref(p), on: p === paper }));
  const current = options.find((o) => o.on)!;
  const roll = doc === "label" ? size === "80" : paper === "58" || paper === "80";
  const seg = (on: boolean) => `grid h-11 place-items-center whitespace-nowrap rounded-xl px-3.5 text-[14px] font-semibold transition-colors ${on ? "bg-white text-[#141012] shadow-sm" : "text-ink-dim hover:text-pink-950"}`;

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

        <nav aria-label="ဘာ ထုတ်မလဲ" className="grid grid-cols-2 gap-1 rounded-2xl bg-[#f4f1f2] p-1">
          <Link href={receiptHref(paper)} replace scroll={false} aria-current={doc === "receipt" ? "page" : undefined} className={seg(doc === "receipt")}>
            ပြေစာ
          </Link>
          <Link href={labelHref(size ?? "100x150")} replace scroll={false} aria-current={doc === "label" ? "page" : undefined} className={seg(doc === "label")}>
            ပို့ဆောင်ရေး Label
          </Link>
        </nav>

        {doc === "receipt" ? (
          <div className="ml-auto flex items-center gap-1.5">
            {(["png", "pdf"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => run(k)}
                disabled={!!busy}
                aria-busy={busy === k}
                className="inline-flex h-11 items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-3.5 text-[14px] font-semibold ring-1 ring-black/10 hover:bg-[#f6f4f5] disabled:opacity-60"
              >
                {busy === k ? (
                  <Spinner className="h-4 w-4" />
                ) : (
                  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    {k === "png" ? <path d="M4 6a2 2 0 012-2h12a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2zM4 16l5-5 4 4 3-3 4 4M15 9h.01" /> : <path d="M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h4" />}
                  </svg>
                )}
                {k === "png" ? "ပုံ" : "PDF"}
              </button>
            ))}
          </div>
        ) : null}
        <button type="button" onClick={() => window.print()} className={`btn-primary ${doc === "receipt" ? "" : "ml-auto"} inline-flex h-11 items-center gap-2 rounded-full px-5 text-[14.5px] font-semibold`}>
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M7 8V3h10v5M7 17H5a2 2 0 01-2-2v-5a2 2 0 012-2h14a2 2 0 012 2v5a2 2 0 01-2 2h-2M7 14h10v7H7z" />
          </svg>
          Print
        </button>
      </div>

      <div className="mx-auto flex max-w-[1000px] flex-wrap items-center gap-x-3 gap-y-1.5 px-3 pb-2.5 sm:px-4">
        <nav aria-label="စက္ကူ အရွယ်" className={`grid gap-1 rounded-2xl bg-[#f4f1f2] p-1 max-sm:w-full ${options.length === 4 ? "grid-cols-4" : "grid-cols-2"}`}>
          {options.map((o) => (
            <Link key={o.key} href={o.href} replace scroll={false} aria-current={o.on ? "page" : undefined} title={o.hint} className={seg(o.on)}>
              {o.label}
            </Link>
          ))}
        </nav>
        <p className="min-w-0 flex-1 text-[12.5px] leading-[1.6] text-ink-dim">
          {current.hint} — Print box မှာ စက္ကူ {current.label} ရွေးပါ{roll ? "၊ Margin ကို “None” ထားပါ" : ""}။
        </p>
        {note ? (
          <p role="status" className={`w-full rounded-xl px-3 py-2 text-[13.5px] font-semibold ${note.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>
            {note.text}
          </p>
        ) : null}
        <Link href="/app/printer" className="inline-flex h-11 items-center whitespace-nowrap rounded-full px-3 text-[13px] font-semibold text-pink-700 hover:bg-pink-50">
          Printer မထွက်ရင် →
        </Link>
      </div>
    </div>
  );
}
