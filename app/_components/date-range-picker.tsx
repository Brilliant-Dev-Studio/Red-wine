"use client";

import "react-day-picker/style.css";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { DayPicker, type DateRange as DayRange } from "react-day-picker";
import { Spinner } from "@/app/_components/ui/spinner";
import { fmtYmd, PRESETS, presetLabel, todayYmd, type DateRange, type Preset } from "@/lib/date-range";

/* Date range filter. Presets sit in one row for one-tap ranges; the calendar
   (react-day-picker, range mode) picks any custom range: two months side by
   side on desktop, one month in a bottom sheet on phones. The range lives in
   the URL (?range= or ?from=&to=) so it survives refresh and can be shared. */

const toDate = (ymd: string) => {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const toYmd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// Media query as an external store (no setState in an effect).
function useMedia(query: string) {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export function DateRangePicker({ value }: { value: DateRange }) {
  const router = useRouter();
  const path = usePathname();
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<Preset | null>(null);
  const [open, setOpen] = useState(false);

  function go(qs: string, which: Preset) {
    setBusy(which);
    start(() => router.push(`${path}?${qs}`, { scroll: false }));
  }

  return (
    <div className="flex flex-wrap items-center gap-2" aria-busy={pending}>
      <div role="tablist" aria-label="ကာလ ရွေးမယ်" className="flex flex-wrap gap-1 rounded-2xl bg-white p-1 ring-1 ring-black/[.07]">
        {PRESETS.map((p) => {
          const on = value.preset === p;
          return (
            <button
              key={p}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => go(`range=${p}`, p)}
              className={`inline-flex h-11 items-center gap-1.5 rounded-xl px-3.5 text-[13.5px] font-semibold transition-colors ${
                on ? "bg-[#141012] text-white" : "text-ink-dim hover:bg-[#f4f1f2] hover:text-brand-950"
              }`}
            >
              {pending && busy === p ? <Spinner className="h-3.5 w-3.5" /> : null}
              {presetLabel[p]}
            </button>
          );
        })}
      </div>

      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-haspopup="dialog"
          className={`inline-flex h-[54px] items-center gap-2.5 rounded-2xl px-4 text-[13.5px] font-semibold ring-1 transition-colors ${
            value.preset === "custom" ? "bg-[#141012] text-white ring-[#141012]" : "bg-white text-brand-950 ring-black/[.07] hover:bg-[#faf8f9]"
          }`}
        >
          {pending && busy === "custom" ? (
            <Spinner className="h-4 w-4" />
          ) : (
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" />
            </svg>
          )}
          <span className="num">
            {fmtYmd(value.from)} – {fmtYmd(value.to, true)}
          </span>
          <svg viewBox="0 0 24 24" className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>

        {open ? (
          <CalendarPanel
            value={value}
            onClose={() => setOpen(false)}
            onApply={(from, to) => {
              setOpen(false);
              go(`from=${from}&to=${to}`, "custom");
            }}
          />
        ) : null}
      </div>
    </div>
  );
}

function CalendarPanel({ value, onClose, onApply }: { value: DateRange; onClose: () => void; onApply: (from: string, to: string) => void }) {
  const wide = useMedia("(min-width: 768px)"); // popover instead of a bottom sheet
  const twoMonths = useMedia("(min-width: 1024px)"); // room for two months side by side
  const panel = useRef<HTMLDivElement>(null);
  const today = toDate(todayYmd());
  const [range, setRange] = useState<DayRange | undefined>({ from: toDate(value.from), to: toDate(value.to) });

  // Close on Escape or a click outside (desktop popover).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const onDown = (e: PointerEvent) => wide && !panel.current?.contains(e.target as Node) && !(e.target as HTMLElement).closest("[aria-haspopup=dialog]") && onClose();
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [onClose, wide]);

  const from = range?.from;
  const to = range?.to ?? range?.from;
  const months = twoMonths ? 2 : 1;
  // Show the end of the selection in the last visible month.
  const defaultMonth = new Date((to ?? today).getFullYear(), (to ?? today).getMonth() - (months - 1), 1);

  const summary = from ? (
    <span className="num">
      {fmtYmd(toYmd(from))} – {to ? fmtYmd(toYmd(to), true) : "…"}
      {from && to ? <span className="ml-1.5 text-ink-dim">({Math.round((to.getTime() - from.getTime()) / 86_400_000) + 1} ရက်)</span> : null}
    </span>
  ) : (
    <span className="text-ink-dim">စရက်ကို နှိပ်ပါ</span>
  );

  const body = (
    <>
      <div className="flex items-center justify-between border-b border-black/[.06] px-5 py-3 md:px-4 md:py-1.5">
        <p className="text-[15px] font-semibold md:text-[13.5px]">ရက်ရွေးမယ်</p>
        <button type="button" onClick={onClose} aria-label="ပိတ်မယ်" className="grid h-11 w-11 place-items-center rounded-full text-ink-dim hover:bg-[#f4f1f2] md:h-9 md:w-9">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      <div className="ep-calendar flex justify-center px-3 py-3 md:px-4 md:py-2">
        <DayPicker
          mode="range"
          selected={range}
          onSelect={setRange}
          numberOfMonths={months}
          defaultMonth={defaultMonth}
          disabled={{ after: today }}
          endMonth={today}
          excludeDisabled
          showOutsideDays={!twoMonths}
          fixedWeeks
        />
      </div>
      <div className="flex flex-col gap-3 border-t border-black/[.06] px-5 py-4 md:px-4 md:py-3 lg:flex-row lg:items-center lg:justify-between">
        <p className="text-[14px] font-semibold md:text-[12.5px]">{summary}</p>
        <div className="flex gap-2">
          <button type="button" onClick={() => setRange(undefined)} className="h-11 flex-1 rounded-full px-4 text-[14px] font-semibold text-ink-dim ring-1 ring-black/10 hover:bg-[#f4f1f2] md:h-9 md:text-[13px] lg:flex-none">
            ရှင်းမယ်
          </button>
          <button
            type="button"
            disabled={!from}
            onClick={() => from && onApply(toYmd(from), toYmd(to ?? from))}
            className="btn-primary h-11 flex-1 rounded-full px-6 text-[14px] font-semibold disabled:cursor-not-allowed disabled:opacity-50 md:h-9 md:px-5 md:text-[13px] lg:flex-none"
          >
            ကြည့်မယ်
          </button>
        </div>
      </div>
    </>
  );

  if (!wide) {
    // Phone: bottom sheet over a dimmed page.
    return (
      <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="ရက်ရွေးမယ်">
        <button type="button" aria-label="ပိတ်မယ်" onClick={onClose} className="absolute inset-0 bg-[#141012]/50" />
        <div ref={panel} className="sheet-up absolute inset-x-0 bottom-0 max-h-[92svh] overflow-y-auto rounded-t-[28px] bg-white pb-[env(safe-area-inset-bottom)]">
          {body}
        </div>
      </div>
    );
  }

  return (
    <div ref={panel} role="dialog" aria-label="ရက်ရွေးမယ်" className="absolute left-0 top-[62px] z-40 rounded-[20px] bg-white lg:left-auto lg:right-0 shadow-[0_30px_80px_-30px_rgba(28,4,16,.45)] ring-1 ring-black/[.07]">
      {body}
    </div>
  );
}
