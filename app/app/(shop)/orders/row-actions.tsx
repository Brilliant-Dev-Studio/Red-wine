"use client";

import Link from "next/link";
import { useLayoutEffect, useId, useRef, useState } from "react";

const ICONS = {
  edit: "M15 5l4 4M4 16L17 3a2.83 2.83 0 014 4L8 20l-5 1z",
  view: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z",
  print: "M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z",
  png: "M4 6a2 2 0 012-2h12a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2zM4 16l5-5 4 4 3-3 4 4M15 9h.01",
  pdf: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h4",
  more: "M5 12h.01M12 12h.01M19 12h.01",
};

function Ico({ d, className = "h-[18px] w-[18px]" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

/**
 * Per-order actions: Print right on the row (lg+), the rest behind "⋯".
 * Picture / PDF open the receipt page in a new tab, which saves the file itself.
 */
export function RowActions({ id, no, canEdit }: { canEdit: boolean; id: string; no: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const panel = menu.current;
      const rect = trigger.current?.getBoundingClientRect();
      if (!panel || !rect) return;
      const above = rect.top - (document.querySelector("header")?.getBoundingClientRect().bottom ?? 72) - 14;
      const below = window.innerHeight - rect.bottom - 14;
      const up = below < panel.scrollHeight && above > below;
      panel.style.top = up ? "auto" : "calc(100% + 6px)";
      panel.style.bottom = up ? "calc(100% + 6px)" : "auto";
      panel.style.maxHeight = Math.max(0, up ? above : below) + "px";
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    const off = (e: MouseEvent | TouchEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("mousedown", off);
    document.addEventListener("touchstart", off);
    document.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      document.removeEventListener("mousedown", off);
      document.removeEventListener("touchstart", off);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const item = "flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-[14.5px] font-semibold hover:bg-[#f6f4f5]";
  const iconBtn = "grid h-11 w-11 place-items-center rounded-full text-ink-dim ring-1 ring-black/[.08] bg-white transition-colors hover:text-pink-700 hover:ring-pink-200";

  return (
    <div ref={box} className={`relative flex items-center justify-end gap-1.5 ${open ? "z-[25]" : "z-10"}`}>
      <a href={`/app/print/${id}?auto=1`} target="_blank" rel="noopener" title="Print" aria-label={`${no} Print ထုတ်မယ်`} className={`${iconBtn} hidden lg:grid`}>
        <Ico d={ICONS.print} />
      </a>
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`${no} လုပ်ဆောင်ချက်များ`}
        title="နောက်ထပ်"
        className={`${iconBtn} ${open ? "text-pink-700 ring-pink-300" : ""}`}
      >
        <Ico d={ICONS.more} className="h-5 w-5" />
      </button>
      {open ? (
        <div ref={menu} id={menuId} role="menu" className="fade-in absolute right-0 max-w-[calc(100vw-4rem)] w-[15rem] overflow-y-auto overscroll-contain rounded-2xl bg-white p-1.5 shadow-[0_18px_40px_-12px_rgba(20,16,18,.35)] ring-1 ring-black/[.08]">
          <p className="num px-3 pb-1 pt-1.5 text-[12px] font-semibold text-ink-dim">ပြေစာ {no}</p>
          <Link role="menuitem" href={`/app/orders/${id}`} onClick={() => setOpen(false)} className={item}>
            <Ico d={ICONS.view} />
            အသေးစိတ် ကြည့်မယ်
          </Link>
          {canEdit && (
            <Link role="menuitem" href={`/app/orders/${id}/edit`} onClick={() => setOpen(false)} className={item}>
              <Ico d={ICONS.edit} />
              အော်ဒါ ပြင်မယ်
            </Link>
          )}
          <a role="menuitem" href={`/app/print/${id}?auto=1`} target="_blank" rel="noopener" onClick={() => setOpen(false)} className={item}>
            <Ico d={ICONS.print} />
            Print ထုတ်မယ်
          </a>
          <div className="my-1 border-t border-black/[.06]" />
          <a role="menuitem" href={`/app/print/${id}?save=png`} target="_blank" rel="noopener" onClick={() => setOpen(false)} className={item}>
            <Ico d={ICONS.png} />
            <span className="min-w-0 flex-1">
              ပုံအဖြစ် သိမ်းမယ်
              <span className="block text-[12px] font-normal text-ink-dim">Viber / Messenger ပို့ဖို့</span>
            </span>
          </a>
          <a role="menuitem" href={`/app/print/${id}?save=pdf`} target="_blank" rel="noopener" onClick={() => setOpen(false)} className={item}>
            <Ico d={ICONS.pdf} />
            <span className="min-w-0 flex-1">
              PDF အဖြစ် သိမ်းမယ်
              <span className="block text-[12px] font-normal text-ink-dim">Email / file အဖြစ် ပို့ဖို့</span>
            </span>
          </a>
        </div>
      ) : null}
    </div>
  );
}
