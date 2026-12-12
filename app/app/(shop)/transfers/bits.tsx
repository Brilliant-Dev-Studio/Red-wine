import type { TransferStatus } from "@/lib/db/schema";

/* Shared labels for the transfer pages. Status always shows icon + words. */

export const STATUS: Record<TransferStatus, { label: string; chip: string; icon: string }> = {
  sent: { label: "လမ်းမှာ", chip: "bg-sky-50 text-sky-900 ring-sky-200", icon: "M3 7h11v9H3zM14 10h4l3 3v3h-7M7.5 19.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM17.5 19.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3z" },
  received: { label: "လက်ခံပြီး", chip: "bg-emerald-50 text-emerald-900 ring-emerald-200", icon: "M5 12.5l4.5 4.5L19 7.5" },
  cancelled: { label: "ပယ်ဖျက်", chip: "bg-[#f1eef0] text-ink-dim ring-black/10", icon: "M6 6l12 12M18 6L6 18" },
};

export const transferNo = (n: number) => `#${String(n).padStart(4, "0")}`;

export const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Yangon", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });

export function Svg({ d, className = "h-[18px] w-[18px]" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

export function StatusChip({ status }: { status: TransferStatus }) {
  const s = STATUS[status];
  return (
    <span className={`inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[12.5px] font-semibold ring-1 ${s.chip}`}>
      <Svg d={s.icon} className="h-3.5 w-3.5" />
      {s.label}
    </span>
  );
}

export const ARROW_OUT = "M4 12h14M13 7l5 5-5 5";
export const ARROW_IN = "M20 12H6M11 7l-5 5 5 5";
