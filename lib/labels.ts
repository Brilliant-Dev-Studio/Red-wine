/*
 * Price / barcode labels: sizes and the selection carried in the print URL.
 * `items` is "itemId:sub:copies,…" where sub is "" (the item itself),
 * "v<variantId>" or "u<packUnitId>". Shared by the picker and the print page.
 */

export const STICKER_SIZES = ["50x30", "40x30", "58", "a4"] as const;
export type StickerSize = (typeof STICKER_SIZES)[number];
export const STICKER_INFO: Record<StickerSize, { label: string; hint: string }> = {
  "50x30": { label: "50×30", hint: "Sticker လိပ် · label printer" },
  "40x30": { label: "40×30", hint: "Sticker လိပ် အသေး" },
  "58": { label: "58mm", hint: "Thermal receipt စက္ကူ လိပ်ပေါ်မှာ" },
  a4: { label: "A4", hint: "A4 sticker စာရွက် · 3×8 = 24 ခု (70×37mm)" },
};
export const isStickerSize = (v: unknown): v is StickerSize => (STICKER_SIZES as readonly unknown[]).includes(v);

export const MAX_LABELS = 500;
export const MAX_COPIES = 200;
export const MAX_LINES = 100;

export type LabelPick = { itemId: string; sub: string; copies: number };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const pickKey = (p: { itemId: string; sub: string }) => `${p.itemId}:${p.sub}`;

export function formatPicks(picks: LabelPick[]) {
  return picks.map((p) => `${p.itemId}:${p.sub}:${p.copies}`).join(",");
}

/** Parse the `items` param; drops anything malformed and caps copies, lines and the total. */
export function parsePicks(raw: string | undefined): LabelPick[] {
  const out: LabelPick[] = [];
  const seen = new Set<string>();
  let total = 0;
  for (const part of (raw ?? "").split(",").slice(0, MAX_LINES)) {
    const [itemId, sub = "", n] = part.split(":");
    if (!itemId || !UUID.test(itemId)) continue;
    if (sub && !(/^[vu]/.test(sub) && UUID.test(sub.slice(1)))) continue;
    const want = Math.min(MAX_COPIES, Math.max(0, Math.floor(Number(n ?? 1)) || 0));
    const copies = Math.min(want, MAX_LABELS - total);
    const key = `${itemId}:${sub}`;
    if (copies <= 0 || seen.has(key)) continue;
    seen.add(key);
    total += copies;
    out.push({ itemId, sub, copies });
  }
  return out;
}

/** One printable line: an item, one of its variants or one of its pack units. */
export type LabelLine = { key: string; itemId: string; sub: string; name: string; detail: string; price: number; barcode: string | null; stock: number | null };

type Src = {
  id: string;
  name: string;
  price: number;
  stock: number | null;
  barcode: string | null;
  variants: { id: string; values: string[]; price: number | null; stock: number; barcode: string | null }[];
  units: { id?: string; name: string; price: number; barcode: string | null }[];
};

/** All label lines for catalog rows: variants replace the item itself; pack units come after. */
export function labelLines(rows: Src[]): LabelLine[] {
  const out: LabelLine[] = [];
  for (const r of rows) {
    if (r.variants.length) {
      for (const v of r.variants)
        out.push({ key: `${r.id}:v${v.id}`, itemId: r.id, sub: `v${v.id}`, name: r.name, detail: v.values.join(" · "), price: v.price ?? r.price, barcode: v.barcode || null, stock: v.stock });
    } else {
      out.push({ key: `${r.id}:`, itemId: r.id, sub: "", name: r.name, detail: "", price: r.price, barcode: r.barcode || null, stock: r.stock });
    }
    for (const u of r.units)
      if (u.id) out.push({ key: `${r.id}:u${u.id}`, itemId: r.id, sub: `u${u.id}`, name: r.name, detail: u.name, price: u.price, barcode: u.barcode || null, stock: null });
  }
  return out;
}
