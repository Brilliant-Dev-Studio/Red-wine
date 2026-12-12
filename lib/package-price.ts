import "server-only";
import { eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "./db";
import { platformSetting } from "./db/schema";
import { DEFAULT_PRICES, PERIODS, type PackagePrices } from "./pricing";

export const PACKAGE_PRICE_KEY = "package_price";
export const PACKAGE_PRICE_TAG = "package-price";

/**
 * Kyat per period (3 / 6 / 12 months): what admins set in Billing, falling
 * back to the defaults in lib/pricing.ts. Cached until an admin saves new ones.
 */
export async function getPackagePrices(): Promise<PackagePrices> {
  "use cache";
  cacheTag(PACKAGE_PRICE_TAG);
  cacheLife("max");
  const [row] = await db.select({ value: platformSetting.value }).from(platformSetting).where(eq(platformSetting.key, PACKAGE_PRICE_KEY));
  const saved = ((row?.value as { prices?: Record<string, unknown> } | undefined)?.prices ?? {}) as Record<string, unknown>;
  const out = { ...DEFAULT_PRICES };
  for (const p of PERIODS) {
    const n = saved[p];
    if (typeof n === "number" && Number.isInteger(n) && n > 0) out[p] = n;
  }
  return out;
}
