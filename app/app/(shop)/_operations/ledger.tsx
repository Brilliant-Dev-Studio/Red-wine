"use client";

import { useState, type ReactNode } from "react";
import { useMoney } from "@/app/_components/money";
import { Icon3D, type Icon3DName } from "@/app/_components/ui/icon-3d";

const card = "min-w-0 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-black/[.06] sm:p-5 xl:p-6";
const action =
  "inline-flex min-h-11 items-center justify-center rounded-full bg-pink-50 px-4 text-sm font-semibold text-pink-700 hover:bg-pink-100";

export function NewRecord({ title, icon, children }: { title: string; icon: Icon3DName; children: ReactNode }) {
  const [show, setShow] = useState(false);
  return (
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold leading-loose">
          <Icon3D name={icon} size={30} />
          {title}
        </h2>
        <button type="button" className={action + " md:hidden"} aria-expanded={show} onClick={() => setShow(!show)}>
          {show ? "ပိတ်မယ်" : "+ ထည့်မယ်"}
        </button>
      </div>
      <div className={`mt-4 border-t border-black/[.06] pt-4 ${show ? "" : "hidden md:block"}`}>{children}</div>
    </section>
  );
}

type RecordRow = { id: string; search: string; tags: string[]; body: ReactNode; amount: number };
type Props = {
  title: string;
  icon: Icon3DName;
  placeholder: string;
  filters: string[];
  rows: RecordRow[];
  amountLabel: string;
  extra?: ReactNode;
};
export function Ledger({ title, icon, placeholder, filters, rows, amountLabel, extra }: Props) {
  const { amt } = useMoney();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [limit, setLimit] = useState(10);
  const q = query.trim().toLowerCase();
  const found = rows.filter((r) => (!filter || r.tags.includes(filter)) && (!q || r.search.toLowerCase().includes(q)));
  return (
    <section className={card}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex min-w-0 items-center gap-2 text-lg font-bold leading-loose">
          <Icon3D name={icon} size={30} />
          {title}
        </h2>
        {extra}
      </div>
      <div className="relative">
        <svg
          aria-hidden
          className="pointer-events-none absolute left-3 top-4 size-5 text-ink-dim"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <circle cx="10" cy="10" r="7" />
          <path d="m15 15 6 6" />
        </svg>
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setLimit(10);
          }}
          placeholder={placeholder}
          aria-label={placeholder}
          className="min-h-12 w-full min-w-0 rounded-2xl bg-[#f6f4f5] py-2 pl-10 pr-3 text-base leading-loose ring-1 ring-black/5 focus:outline-pink-500"
        />
      </div>
      <div className="my-3 flex flex-wrap gap-1.5">
        {["", ...filters].map((tag) => (
          <button
            type="button"
            key={tag}
            aria-pressed={filter === tag}
            onClick={() => {
              setFilter(tag);
              setLimit(10);
            }}
            className={`min-h-11 rounded-xl px-3 py-1 text-sm font-semibold leading-loose ${filter === tag ? "bg-[#141012] text-white" : "bg-[#f6f4f5] text-ink-dim hover:text-pink-700"}`}
          >
            {tag || "အားလုံး"}
          </button>
        ))}
      </div>
      <div
        aria-live="polite"
        className="flex flex-wrap justify-between gap-x-3 rounded-xl bg-pink-50 px-3 py-2 text-sm leading-loose text-pink-700"
      >
        <span>ရလဒ် {found.length} ခု</span>
        <strong>
          {amountLabel} · {amt(found.reduce((sum, r) => sum + r.amount, 0))}
        </strong>
      </div>
      {!found.length && (
        <div className="flex flex-col items-center gap-3 px-2 py-10 text-center text-sm text-ink-dim">
          <Icon3D name="memo" size={44} />
          {rows.length ? "ကိုက်ညီတဲ့ စာရင်း မတွေ့ပါ။" : "မှတ်တမ်း မရှိသေးပါ။"}
          {(query || filter) && (
            <button
              className={action}
              onClick={() => {
                setQuery("");
                setFilter("");
              }}
            >
              အားလုံးပြမယ်
            </button>
          )}
        </div>
      )}
      <div className="divide-y divide-black/[.06] text-sm leading-loose">
        {found.slice(0, limit).map((r) => (
          <article key={r.id} className="space-y-2 py-4 last:pb-0">
            {r.body}
          </article>
        ))}
      </div>
      {found.length > limit && (
        <button type="button" className={action + " mt-4 w-full"} onClick={() => setLimit(limit + 10)}>
          ထပ်ကြည့်မယ် · {found.length - limit} ခု ကျန်
        </button>
      )}
    </section>
  );
}
