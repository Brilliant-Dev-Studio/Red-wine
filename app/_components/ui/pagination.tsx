import Link from "next/link";
import type { ReactNode } from "react";

/** Page numbers to show: first, last, current ±1, with gaps ("…"). */
function pageList(page: number, pages: number): (number | "gap")[] {
  const want = new Set(
    [1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages),
  );
  const out: (number | "gap")[] = [];
  let prev = 0;
  for (const n of [...want].sort((a, b) => a - b)) {
    if (n - prev === 2) out.push(n - 1);
    else if (n - prev > 2) out.push("gap");
    out.push(n);
    prev = n;
  }
  return out;
}

type Props = {
  page: number;
  pages: number;
  total: number;
  size: number;
  /** Link mode (server pages): build the URL for a page. */
  href?: (page: number) => string;
  /** Button mode (client lists). */
  onChange?: (page: number) => void;
  /** Scrolled into view after a page change in button mode. */
  anchorId?: string;
  noun?: string;
};

/**
 * "21–40 / 245 ခု" + prev · numbers · next. Numbers show from `sm:`; phones get
 * a compact "2 / 13". Every control is 44×44. Shown even for a single page
 * (arrows disabled) so the control is always where people expect it.
 */
export function Pagination({
  page,
  pages,
  total,
  size,
  href,
  onChange,
  anchorId,
  noun = "ခု",
}: Props) {
  if (total === 0) return null;
  const from = (page - 1) * size + 1;
  const to = Math.min(total, page * size);

  const go = (n: number) => {
    onChange?.(n);
    if (anchorId) {
      const reduce = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      document
        .getElementById(anchorId)
        ?.scrollIntoView({
          block: "start",
          behavior: reduce ? "auto" : "smooth",
        });
    }
  };

  const base =
    "grid h-11 min-w-11 place-items-center rounded-xl px-2 text-[14px] font-semibold num";
  const idle = `${base} bg-white ring-1 ring-black/[.08] hover:bg-[#f6f4f5]`;
  const off = `${base} bg-white text-black/20 ring-1 ring-black/[.05]`;
  const cur = `${base} bg-[#141012] text-white`;

  const btn = (
    n: number,
    label: string,
    children: ReactNode,
    className: string,
  ) =>
    href ? (
      <Link
        key={n}
        href={href(n)}
        scroll={false}
        aria-label={label}
        title={label}
        className={className}
      >
        {children}
      </Link>
    ) : (
      <button
        key={n}
        type="button"
        onClick={() => go(n)}
        aria-label={label}
        title={label}
        className={className}
      >
        {children}
      </button>
    );

  const arrow = (d: string) => (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={d} />
    </svg>
  );

  return (
    <nav
      aria-label="စာမျက်နှာ"
      className="flex flex-col items-center gap-3 sm:flex-row sm:justify-between"
    >
      <p className="num text-[13px] leading-[1.5] text-ink-dim">
        <span className="font-semibold text-[#141012]">
          {from.toLocaleString("en-US")}–{to.toLocaleString("en-US")}
        </span>{" "}
        / {total.toLocaleString("en-US")} {noun}
      </p>
      <div className="flex items-center gap-1.5">
        {page > 1 ? (
          btn(page - 1, "ရှေ့စာမျက်နှာ", arrow("M15 6l-6 6 6 6"), idle)
        ) : (
          <span aria-hidden className={off}>
            {arrow("M15 6l-6 6 6 6")}
          </span>
        )}

        <span className="num min-w-[4.5rem] text-center text-[14px] font-semibold sm:hidden">
          {page} / {pages}
        </span>
        <span className="hidden items-center gap-1.5 sm:flex">
          {pageList(page, pages).map((n, i) =>
            n === "gap" ? (
              <span
                key={`g${i}`}
                className="w-6 text-center text-ink-dim"
                aria-hidden
              >
                …
              </span>
            ) : n === page ? (
              <span key={n} aria-current="page" className={cur}>
                {n}
              </span>
            ) : (
              btn(n, `စာမျက်နှာ ${n}`, n, idle)
            ),
          )}
        </span>

        {page < pages ? (
          btn(page + 1, "နောက်စာမျက်နှာ", arrow("M9 6l6 6-6 6"), idle)
        ) : (
          <span aria-hidden className={off}>
            {arrow("M9 6l6 6-6 6")}
          </span>
        )}
      </div>
    </nav>
  );
}
