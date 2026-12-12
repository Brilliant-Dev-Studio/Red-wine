"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { METHODS } from "@/app/_components/payment-method";
import { Spinner } from "@/app/_components/ui/spinner";
import type { OrderFilters } from "@/lib/orders-data";

/** Search (debounced), paid / credit tabs and payment-method filter. Lives in the URL. */
export function OrdersToolbar({ base, filters }: { base: string; filters: OrderFilters }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(filters.q);
  const first = useRef(true);

  const go = (patch: Partial<OrderFilters>) => {
    const n = { ...filters, q, ...patch, page: 1 };
    const qs = new URLSearchParams(base);
    if (n.q.trim()) qs.set("q", n.q.trim());
    if (n.status !== "all") qs.set("status", n.status);
    if (n.method !== "all") qs.set("method", n.method);
    start(() => router.replace(`/app/orders?${qs}`, { scroll: false }));
  };

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => go({ q }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <div className="flex flex-col gap-2.5 md:flex-row md:items-center" aria-busy={pending}>
      <label className="relative min-w-0 flex-1">
        <span className="sr-only">အော်ဒါ ရှာမယ်</span>
        <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-dim/60" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
          <path d="M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-3.5-3.5" />
        </svg>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="ပြေစာ၊ ဖောက်သည်၊ ပစ္စည်း၊ ဖုန်း…"
          autoComplete="off"
          enterKeyHint="search"
          className="h-12 w-full rounded-2xl bg-white pl-11 pr-10 text-[16px] outline-none ring-1 ring-black/[.08] placeholder:text-ink-dim/60 focus:ring-2 focus:ring-pink-400"
        />
        {pending ? <Spinner className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-pink-600" /> : null}
      </label>

      <div className="flex gap-2">
        <div role="tablist" aria-label="အခြေအနေ" className="grid flex-1 grid-cols-3 gap-1 rounded-2xl bg-white p-1 ring-1 ring-black/[.07] md:flex-none">
          {(
            [
              ["all", "အားလုံး"],
              ["paid", "ပေးပြီး"],
              ["due", "အကြွေး"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={filters.status === id}
              onClick={() => go({ status: id })}
              className="h-10 whitespace-nowrap rounded-xl px-3.5 text-[13.5px] font-semibold text-ink-dim transition-colors aria-selected:bg-[#141012] aria-selected:text-white"
            >
              {label}
            </button>
          ))}
        </div>
        <label className="shrink-0">
          <span className="sr-only">ငွေပေးချေမှု</span>
          <select
            value={filters.method}
            onChange={(e) => go({ method: e.target.value as OrderFilters["method"] })}
            className="h-12 rounded-2xl bg-white px-3 text-[15px] font-semibold outline-none ring-1 ring-black/[.08] focus:ring-2 focus:ring-pink-400"
          >
            <option value="all">ငွေပေးချေမှု အားလုံး</option>
            {METHODS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
            <option value="credit">အကြွေး သက်သက်</option>
          </select>
        </label>
      </div>
    </div>
  );
}
