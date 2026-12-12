/*
 * Orange POS is sold as one package per shop (a branch is a shop and takes
 * its own package), for 3 months, 6 months or a year at a time, always with
 * the same accounts. Longer periods cost less per month; prices are shown
 * with their monthly rate. Read live prices with getPackagePrices()
 * (lib/package-price.ts).
 */

/** The periods a shop can pay for, in months. */
export const PERIODS = [3, 6, 12] as const;
export type Period = (typeof PERIODS)[number];
export type PackagePrices = Record<Period, number>;

/** Default kyat per period, until an admin sets prices in Billing. */
export const DEFAULT_PRICES: PackagePrices = { 3: 120_000, 6: 228_000, 12: 432_000 };
/** The period used for "per month" figures that aren't tied to a payment (MRR, lists). */
export const STANDARD_PERIOD: Period = 6;

export const isPeriod = (n: number): n is Period => (PERIODS as readonly number[]).includes(n);
export const periodLabel = (m: Period) => (m === 12 ? "၁ နှစ်" : `${m} လ`);

/** Accounts that come with the package, per shop (the owner login is always 1). */
export const STAFF_LIMITS = { manager: 2, cashier: 5 } as const;

/** Stored as `plan` on payments and invoices made since the single package. */
export const PACKAGE_PLAN = "package";
export const PACKAGE_NAME = "Orange POS";

/** Kyat per month for a period's price (rounded to the kyat). */
export const perMonth = (price: number, months: number) => Math.round(price / months);
/** Kyat per month at the standard period, for estimates. */
export const standardMonthly = (prices: PackagePrices) => perMonth(prices[STANDARD_PERIOD], STANDARD_PERIOD);

/** Plan name on a payment or invoice; older ones still carry the retired tiers. */
const LEGACY_PLANS: Record<string, string> = { starter: "Starter", business: "Business", pro: "Pro" };
export const planName = (plan: string) => (plan === PACKAGE_PLAN ? PACKAGE_NAME : (LEGACY_PLANS[plan] ?? plan));

export const fmtMMK = (n: number) => new Intl.NumberFormat("en-US").format(n);
