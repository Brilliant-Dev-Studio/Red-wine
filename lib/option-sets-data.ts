import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "./db";
import { category, optionSet } from "./db/schema";

/** A reusable Size / colour list, with the names of the categories it fills in for. */
export type OptionSetRow = { id: string; name: string; option: string; values: string[]; categoryIds: string[]; categories: string[] };

export async function getOptionSets(shopId: string) {
  const [sets, cats] = await Promise.all([
    db.select().from(optionSet).where(eq(optionSet.shopId, shopId)).orderBy(asc(optionSet.createdAt)),
    db.select({ id: category.id, name: category.name }).from(category).where(eq(category.shopId, shopId)).orderBy(asc(category.name)),
  ]);
  const name = new Map(cats.map((c) => [c.id, c.name]));
  const rows: OptionSetRow[] = sets.map((s) => {
    const ids = s.categoryIds.filter((id) => name.has(id));
    return { id: s.id, name: s.name, option: s.option, values: s.values, categoryIds: ids, categories: ids.map((id) => name.get(id)!) };
  });
  return { sets: rows, categories: cats };
}
