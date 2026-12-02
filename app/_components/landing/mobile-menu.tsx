"use client";

import Link from "next/link";
import { useRef } from "react";

/* Phone/tablet nav: a <details> dropdown that closes once a link is chosen. */
export function MobileMenu({ links }: { links: [string, string][] }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const close = () => ref.current?.removeAttribute("open");

  return (
    <details ref={ref} className="group relative lg:hidden">
      <summary
        aria-label="Menu"
        className="grid h-11 w-11 cursor-pointer list-none place-items-center rounded-full ring-1 ring-black/10 transition-colors hover:bg-white [&::-webkit-details-marker]:hidden"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <path d="M4 8h16M4 16h16" className="group-open:hidden" />
          <path d="M6 6l12 12M18 6L6 18" className="hidden group-open:block" />
        </svg>
      </summary>
      <div className="absolute right-0 top-14 w-64 rounded-2xl bg-white p-2 shadow-[0_24px_48px_-20px_rgba(28,4,16,.35)] ring-1 ring-black/5">
        {links.map(([label, href]) => (
          <a
            key={href}
            href={href}
            onClick={close}
            className="block rounded-xl px-4 py-3 text-[15px] font-medium transition-colors hover:bg-pink-50 hover:text-pink-600"
          >
            {label}
          </a>
        ))}
        <div className="my-2 h-px bg-black/5" />
        <Link
          href="/login"
          onClick={close}
          className="block rounded-xl px-4 py-3 text-[15px] font-medium transition-colors hover:bg-pink-50 hover:text-pink-600"
        >
          ဝင်ရန်
        </Link>
      </div>
    </details>
  );
}
