import type { StockReason } from "@/lib/db/schema";

export type StockMode = "in" | "out" | "count";

/** Label, line-icon path and colour for each reason (always shown with its label). */
export const REASONS: Record<StockReason, { label: string; mode: StockMode | "sale" | "transfer"; icon: string; tone: string }> = {
  purchase: { label: "ဝယ်ယူ", mode: "in", icon: "M12 5v14M5 12h14", tone: "bg-emerald-50 text-emerald-700" },
  return: { label: "ပြန်လာ", mode: "in", icon: "M9 14L4 9l5-5M4 9h11a5 5 0 010 10h-3", tone: "bg-sky-50 text-sky-700" },
  damage: { label: "ပျက်စီး", mode: "out", icon: "M12 3l9 16H3zM12 10v4M12 17h.01", tone: "bg-red-50 text-red-700" },
  defect: { label: "ချို့ယွင်း", mode: "out", icon: "M12 22a10 10 0 100-20 10 10 0 000 20zM15 9l-6 6M9 9l6 6", tone: "bg-rose-50 text-rose-700" },
  expired: { label: "သက်တမ်းကုန်", mode: "out", icon: "M12 22a10 10 0 100-20 10 10 0 000 20zM12 6v6l4 2", tone: "bg-amber-50 text-amber-800" },
  lost: { label: "ပျောက်", mode: "out", icon: "M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-3.5-3.5M8.5 11h5", tone: "bg-orange-50 text-orange-700" },
  use: { label: "ဆိုင်သုံး", mode: "out", icon: "M4 20h16M6 20V9l6-5 6 5v11", tone: "bg-violet-50 text-violet-700" },
  count: { label: "စာရင်းစစ်", mode: "count", icon: "M9 5h6M9 3h6v4H9zM6 5H5v16h14V5h-1M9 13l2 2 4-4", tone: "bg-amber-50 text-amber-800" },
  transfer_out: { label: "လွှဲပို့", mode: "transfer", icon: "M4 12h13M13 7l5 5-5 5M20 5v14", tone: "bg-indigo-50 text-indigo-700" },
  transfer_in: { label: "လွှဲလက်ခံ", mode: "transfer", icon: "M20 12H7M11 7l-5 5 5 5M4 5v14", tone: "bg-teal-50 text-teal-700" },
  sale: { label: "ရောင်းချ", mode: "sale", icon: "M3 4h2l2.2 10.5a1.5 1.5 0 001.5 1.2h8.6a1.5 1.5 0 001.5-1.1L21 8H6.2", tone: "bg-brand-50 text-brand-700" },
};

export const MODE_REASONS: Record<StockMode, StockReason[]> = {
  in: ["purchase", "return"],
  out: ["damage", "defect", "expired", "lost", "use"],
  count: ["count"],
};
