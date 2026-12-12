"use client";

import { useState } from "react";
import { AnnouncementCard } from "@/app/_components/announcement-card";
import type { ShopAnnouncement } from "@/lib/announcements";

// Same name as DISMISS_COOKIE in lib/announcements.ts (server-only).
const COOKIE = "ep_ann_hidden";

/** Add one id to the "hidden" cookie (last 30 kept) so the server stops sending it. */
function rememberHidden(id: string) {
  const prev = decodeURIComponent(document.cookie.match(new RegExp(`(?:^|; )${COOKIE}=([^;]*)`))?.[1] ?? "")
    .split(",")
    .filter(Boolean);
  const next = [...prev.filter((x) => x !== id), id].slice(-30).join(",");
  document.cookie = `${COOKIE}=${encodeURIComponent(next)}; path=/app; max-age=${60 * 60 * 24 * 120}; samesite=lax`;
}

/** Orange POS messages at the top of the shop app; each can be hidden on this device. */
export function AnnouncementsBar({ items }: { items: ShopAnnouncement[] }) {
  const [hidden, setHidden] = useState<string[]>([]);
  const shown = items.filter((a) => !hidden.includes(a.id));
  if (shown.length === 0) return null;

  function hide(id: string) {
    setHidden((h) => [...h, id]);
    rememberHidden(id);
  }

  return (
    <section aria-label="Orange POS ကြေညာချက်" className="mb-4 space-y-2">
      {shown.map((a) => (
        <AnnouncementCard
          key={a.id}
          title={a.title}
          body={a.body}
          tone={a.tone}
          action={
            <button
              type="button"
              onClick={() => hide(a.id)}
              aria-label={`"${a.title}" ကို ပိတ်မယ်`}
              title="ပိတ်မယ်"
              className="-my-1.5 -mr-2 grid h-11 w-11 shrink-0 place-items-center rounded-full opacity-70 transition hover:bg-black/5 hover:opacity-100"
            >
              <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          }
        />
      ))}
    </section>
  );
}
