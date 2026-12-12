import type { ReactNode } from "react";

type Tone = "info" | "warning";

const TONE: Record<Tone, { box: string; icon: string; d: string; label: string }> = {
  info: { box: "bg-sky-50 text-sky-950 ring-sky-200", icon: "text-sky-700", d: "M12 8h.01M11 12h1v5h1M12 21a9 9 0 100-18 9 9 0 000 18z", label: "သတင်း" },
  warning: { box: "bg-amber-50 text-amber-950 ring-amber-200", icon: "text-amber-700", d: "M12 9v4M12 17h.01M10.3 3.9L2 18a2 2 0 001.7 3h16.6a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z", label: "သတိပေးချက်" },
};

/** One Orange POS announcement as shop users see it. `action` is the dismiss button slot. */
export function AnnouncementCard({ title, body, tone, action }: { title: string; body?: string | null; tone: Tone; action?: ReactNode }) {
  const t = TONE[tone];
  return (
    <div className={`flex items-start gap-3 rounded-2xl px-4 py-3 ring-1 ${t.box}`}>
      <svg viewBox="0 0 24 24" className={`mt-0.5 h-5 w-5 shrink-0 ${t.icon}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={t.d} />
      </svg>
      <div className="min-w-0 flex-1 leading-relaxed">
        <p className="text-[14.5px] font-semibold">
          <span className="sr-only">{t.label}: </span>
          {title}
        </p>
        {body ? <p className="mt-0.5 whitespace-pre-line text-[13.5px] opacity-85">{body}</p> : null}
      </div>
      {action}
    </div>
  );
}
