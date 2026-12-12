"use client";

import { useState, type ReactNode } from "react";
import { Icon3D, type Icon3DName } from "@/app/_components/ui/icon-3d";
import type { BusinessType } from "@/lib/db/shop-schema";
import { fmtMMK } from "@/lib/pricing";
import { businessTypeLabel } from "@/lib/shop-labels";

type ShopRank = { id: string; name: string; businessType: BusinessType; value: number; revenue?: number };
type NameRank = { name: string; value: number };

const TABS = [
  ["orders", "Order", "ဒီကာလ order အများဆုံး", "cart"],
  ["products", "Product", "Product အများဆုံး ထည့်ထား", "package"],
  ["services", "Service", "Service အများဆုံး ထည့်ထား", "scissors"],
] as const satisfies readonly (readonly [string, string, string, Icon3DName])[];
type Tab = (typeof TABS)[number][0];

/* Leaderboards as compact one-line rows: rank, name, a thin magnitude bar
   (one hue), the value written out, and a secondary fact. */
export function ShopRankings({ data }: { data: Record<Tab, ShopRank[]> }) {
  const [tab, setTab] = useState<Tab>("orders");
  const rows = data[tab];
  const max = Math.max(1, ...rows.map((r) => r.value));
  const unit = tab === "orders" ? "order" : "ခု";

  return (
    <div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div role="tablist" aria-label="Ranking" className="flex gap-1 rounded-xl bg-[#f4f1f2] p-1 sm:inline-flex">
          {TABS.map(([key, label, , icon]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              aria-controls="ranking-panel"
              onClick={() => setTab(key)}
              className={`inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-lg px-3 text-[13.5px] font-semibold transition-colors sm:flex-none ${tab === key ? "bg-white text-pink-950 shadow-sm" : "text-ink-dim hover:text-pink-950"}`}
            >
              <Icon3D name={icon} size={18} className={tab === key ? "" : "opacity-60 grayscale-[.4]"} />
              {label}
            </button>
          ))}
        </div>
        <p className="text-[12.5px] text-ink-dim">{TABS.find((t) => t[0] === tab)?.[2]}</p>
      </div>

      <ol id="ranking-panel" role="tabpanel" className="@container mt-3 divide-y divide-black/[.05]">
        {rows.length === 0 ? (
          <li className="py-8 text-center text-[14px] text-ink-dim">ဒီကာလမှာ data မရှိသေးပါ။</li>
        ) : (
          rows.map((r, i) => {
            const sub =
              tab === "orders" && r.revenue !== undefined ? (
                <>
                  <span className="num">{fmtMMK(r.revenue)}</span> ကျပ်
                </>
              ) : (
                businessTypeLabel[r.businessType]
              );
            return (
              <RankRow key={r.id} rank={i + 1} name={r.name} sub={sub} pct={r.value / max}>
                <span className="num">{fmtMMK(r.value)}</span> <span className="text-[12px] font-medium text-ink-dim">{unit}</span>
              </RankRow>
            );
          })
        )}
      </ol>
    </div>
  );
}

/** Which services the most shops offer. */
export function PopularServices({ rows }: { rows: NameRank[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (rows.length === 0) return <p className="py-8 text-center text-[14px] text-ink-dim">Service မရှိသေးပါ။</p>;
  return (
    <ol className="@container divide-y divide-black/[.05]">
      {rows.map((r, i) => (
        <RankRow key={r.name} rank={i + 1} name={r.name} pct={r.value / max}>
          <span className="num">{r.value}</span> <span className="text-[12px] font-medium text-ink-dim">ဆိုင်</span>
        </RankRow>
      ))}
    </ol>
  );
}

function RankRow({ rank, name, sub, pct, children }: { rank: number; name: string; sub?: ReactNode; pct: number; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <span
        aria-label={`အဆင့် ${rank}`}
        className={`num grid h-6 w-6 shrink-0 place-items-center rounded-md text-[12.5px] font-bold ${rank === 1 ? "bg-pink-950 text-white" : rank <= 3 ? "bg-[#f4f1f2] text-pink-950" : "text-ink-dim"}`}
      >
        {rank}
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[14px] font-semibold">{name}</div>
        {sub ? <div className="truncate text-[12px] text-ink-dim @lg:hidden">{sub}</div> : null}
      </div>
      <div className="hidden h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-pink-50 @sm:block @md:w-20 @2xl:w-28" aria-hidden>
        <div className="h-full rounded-full bg-pink-500" style={{ width: `${pct * 100}%` }} />
      </div>
      <span className="min-w-[4.5rem] shrink-0 text-right text-[14px] font-semibold">{children}</span>
      {sub ? <span className="hidden w-28 shrink-0 text-right text-[12.5px] text-ink-dim @lg:block">{sub}</span> : null}
    </li>
  );
}
