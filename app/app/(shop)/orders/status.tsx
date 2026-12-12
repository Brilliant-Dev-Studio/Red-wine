import type { Money } from "@/lib/currency";

/** Paid in full, or how much was left on credit — always icon + words. */
export function Status({ due, m }: { due: number; m: Money }) {
  return due > 0 ? (
    <span className="num inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-amber-50 px-2 py-0.5 text-[12px] font-semibold text-amber-900">
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
        <path d="M12 7v5l3 2M12 21a9 9 0 100-18 9 9 0 000 18z" />
      </svg>
      အကြွေး {m.fmt(due)}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-emerald-50 px-2 py-0.5 text-[12px] font-semibold text-emerald-800">
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
      ပေးပြီး
    </span>
  );
}
