import type { VariantOption } from "./db/schema";

/*
 * What the item form offers when a product has variants: option kinds
 * (Size, အရောင်, Model …) and their values, built from the shop's saved lists,
 * the values its other products already use, and a few built-in defaults.
 * Plain data, so it can be built on the server and passed to the client.
 */

export const MAX_OPTIONS = 3;
export const MAX_VARIANTS = 200;

const PRESETS: [string, string[]][] = [
  ["Size", ["S", "M", "L", "XL", "XXL"]],
  ["အရောင်", ["အဖြူ", "အမည်း", "အနီ", "အပြာ", "အစိမ်း", "အဝါ", "ပန်းရောင်", "ခရမ်း", "မီးခိုး", "အညို"]],
  ["Model", []],
  ["ပမာဏ", []],
  ["အရသာ", []],
];

export type OptionLibrary = {
  /** Option kinds, most useful first. */
  kinds: string[];
  /** Known values per kind, in a sensible order. */
  values: Record<string, string[]>;
  /** Category name → options to fill in for a new product (from linked lists, all values on). */
  fill: Record<string, VariantOption[]>;
  /** Category name → option kinds its products use (values left for the person to pick). */
  kindsByCategory: Record<string, string[]>;
};

type SetLike = { option: string; values: string[]; categories: string[] };
type RowLike = { kind: string; category: string | null; options: VariantOption[] };

export function buildOptionLibrary(rows: RowLike[], sets: SetLike[]): OptionLibrary {
  const values = new Map<string, string[]>();
  const uses = new Map<string, number>();
  const add = (kind: string, list: string[], weight: number) => {
    const have = values.get(kind) ?? [];
    for (const v of list) if (!have.includes(v)) have.push(v);
    values.set(kind, have);
    uses.set(kind, (uses.get(kind) ?? 0) + weight);
  };

  for (const s of sets) add(s.option, s.values, 5);
  const products = rows.filter((r) => r.kind === "product" && r.options.length);
  for (const r of products) for (const o of r.options) add(o.name, o.values, 1);
  for (const [kind, list] of PRESETS) add(kind, list, 0);

  const order = PRESETS.map(([k]) => k);
  const kinds = [...values.keys()].sort((a, b) => (uses.get(b) ?? 0) - (uses.get(a) ?? 0) || order.indexOf(a) - order.indexOf(b));

  const fill: Record<string, VariantOption[]> = {};
  for (const s of sets)
    for (const c of s.categories) {
      const list = (fill[c] ??= []);
      if (list.length < MAX_OPTIONS && !list.some((o) => o.name === s.option)) list.push({ name: s.option, values: [...s.values] });
    }

  const kindsByCategory: Record<string, string[]> = {};
  for (const r of products) if (r.category && !kindsByCategory[r.category]) kindsByCategory[r.category] = r.options.map((o) => o.name);

  return { kinds, values: Object.fromEntries(values), fill, kindsByCategory };
}

export const EMPTY_LIBRARY: OptionLibrary = buildOptionLibrary([], []);
