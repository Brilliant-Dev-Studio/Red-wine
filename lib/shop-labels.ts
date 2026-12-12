import type { BusinessType, ShopStatus } from "./db/shop-schema";

export const DEMO_DAYS = 14;

export const businessTypeLabel: Record<BusinessType, string> = {
  retail: "လက်လီဆိုင်",
  online: "အွန်လိုင်းရှော့ပ်",
  service: "ဝန်ဆောင်မှု",
};

export const statusLabel: Record<ShopStatus, string> = {
  active: "ဖွင့်ထား",
  demo: "Demo",
  suspended: "ပိတ်ထား",
};

/* Shop health from sales: is the shop really using the till? */
export type Health = "new" | "ok" | "quiet" | "idle";
export const QUIET_DAYS = 3;
export const IDLE_DAYS = 14;

export function healthOf(r: { lastSaleAt: string | null; createdAt: string }, now = Date.now()): { health: Health; days: number | null } {
  const days = (iso: string) => Math.floor((now - Date.parse(iso)) / 86_400_000);
  if (!r.lastSaleAt) return { health: days(r.createdAt) < QUIET_DAYS ? "new" : "idle", days: null };
  const d = Math.max(0, days(r.lastSaleAt));
  return { health: d >= IDLE_DAYS ? "idle" : d >= QUIET_DAYS ? "quiet" : "ok", days: d };
}

export const healthLabel: Record<Health, string> = {
  new: "အသစ်",
  ok: "သုံးနေ",
  quiet: "ငြိမ်နေ",
  idle: "ရပ်နေ",
};
