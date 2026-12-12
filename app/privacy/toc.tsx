"use client";

import { useEffect, useState } from "react";

/**
 * Contents links for the privacy page. With `spy`, the section being read is
 * highlighted (and gets aria-current) as the page scrolls.
 */
export function TocLinks({ items, spy = false, className = "" }: { items: readonly { id: string; title: string }[]; spy?: boolean; className?: string }) {
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    if (!spy) return;
    const els = items.map((s) => document.getElementById(s.id)).filter((e): e is HTMLElement => !!e);
    const seen = new Map<string, boolean>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) seen.set(e.target.id, e.isIntersecting);
        const first = items.find((s) => seen.get(s.id));
        if (first) setActive(first.id);
      },
      // A section counts as "being read" while it crosses the upper part of the screen.
      { rootMargin: "-112px 0px -55% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [items, spy]);

  return (
    <ol className={`text-[14.5px] ${className}`}>
      {items.map((s, i) => {
        const on = spy && active === s.id;
        return (
          <li key={s.id}>
            <a
              href={`#${s.id}`}
              aria-current={on ? "location" : undefined}
              className={`flex min-h-11 items-center gap-2.5 rounded-xl px-3 leading-[1.6] transition-colors ${
                on ? "bg-pink-50 font-semibold text-pink-700" : "text-[#5b5357] hover:bg-black/[.04] hover:text-[#1d1a1b]"
              }`}
            >
              <span className={`num w-5 shrink-0 text-right text-[12.5px] ${on ? "text-pink-600" : "text-[#8a8185]"}`}>{i + 1}</span>
              <span>{s.title}</span>
            </a>
          </li>
        );
      })}
    </ol>
  );
}
