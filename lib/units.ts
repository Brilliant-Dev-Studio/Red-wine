/* Pack units (ကတ် = 6 ဘူး, ဖာ = 24 ဘူး). Stock is kept in the base unit;
   these helpers are shared by server and client. */

export type PackUnit = { id?: string; name: string; factor: number; price: number; barcode: string | null };

/** Common bigger units shown as suggestions in the item form. */
export const PACK_SUGGESTIONS = ["ကတ်", "ဖာ", "ဒါဇင်", "ပုံး", "ထုပ်", "ထုပ်ကြီး", "ဗူးကြီး", "အိတ်ကြီး", "ကာတွန်"];

/**
 * 77 ဘူး with ဖာ = 24 and ကတ် = 6 → "3 ဖာ 5 ဘူး" (largest unit first).
 * Null when there are no pack units or nothing fits in one.
 */
export function stockBreakdown(stock: number | null, base: string, units: { name: string; factor: number }[]): string | null {
  if (!units.length || !stock || stock <= 0) return null;
  let left = stock;
  const parts: string[] = [];
  for (const u of [...units].sort((a, b) => b.factor - a.factor)) {
    const n = Math.floor(left / u.factor);
    if (n > 0) {
      parts.push(`${n} ${u.name}`);
      left -= n * u.factor;
    }
  }
  if (!parts.length) return null;
  if (left) parts.push(`${left} ${base}`);
  return parts.join(" ");
}
