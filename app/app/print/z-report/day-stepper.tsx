"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

/** Previous day · date picker · next day, for the Z-report toolbar. */
export function DayStepper({ day, prev, next, today, hrefFor }: { day: string; prev: string; next: string | null; today: string; hrefFor: Record<"prev" | "next", string> & { base: string } }) {
  const router = useRouter();
  const btn = "grid h-11 w-11 shrink-0 place-items-center rounded-xl text-ink-dim ring-1 ring-black/10";
  const arrow = (d: string) => (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );

  return (
    <div className="flex items-center gap-1.5" role="group" aria-label="ရက်စွဲ ရွေးမယ်">
      <Link href={hrefFor.prev} replace scroll={false} aria-label={`အရင်နေ့ (${prev})`} title="အရင်နေ့" className={`${btn} hover:bg-[#f6f4f5]`}>
        {arrow("M15 6l-6 6 6 6")}
      </Link>
      <input
        type="date"
        value={day}
        max={today}
        aria-label="ရက်စွဲ"
        onChange={(e) => {
          const v = e.target.value;
          if (/^\d{4}-\d{2}-\d{2}$/.test(v)) router.replace(`${hrefFor.base}${hrefFor.base.includes("?") ? "&" : "?"}date=${v}`, { scroll: false });
        }}
        className="num h-11 w-[9.5rem] rounded-xl bg-white px-2.5 text-[16px] font-semibold ring-1 ring-black/10"
      />
      {next ? (
        <Link href={hrefFor.next} replace scroll={false} aria-label={`နောက်နေ့ (${next})`} title="နောက်နေ့" className={`${btn} hover:bg-[#f6f4f5]`}>
          {arrow("M9 6l6 6-6 6")}
        </Link>
      ) : (
        <span aria-hidden className={`${btn} opacity-40`}>
          {arrow("M9 6l6 6-6 6")}
        </span>
      )}
    </div>
  );
}
