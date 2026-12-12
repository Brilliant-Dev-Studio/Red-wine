import "server-only";
import { eq } from "drizzle-orm";
import { db } from "./db";
import { customer } from "./db/schema";
import type { ImportRow, ImportSummary } from "./import-types";
import { mapColumns, type Sheet } from "./sheet-read";

/*
 * Customers from a spreadsheet. A row matches an existing customer by phone
 * number (else by exact name when neither has a phone); matches are updated
 * with the filled-in cells, the rest are added. Same rules as the form:
 * name required, phone at least 6 digits and not used by someone else.
 */

type F = "name" | "phone" | "address" | "note";
const ALIASES: Record<F, string[]> = {
  name: ["နာမည်", "အမည်", "ဖောက်သည်", "name", "customer"],
  phone: ["ဖုန်း", "ဖုန်းနံပါတ်", "phone", "mobile", "tel"],
  address: ["လိပ်စာ", "address"],
  note: ["မှတ်ချက်", "note", "notes"],
};

const digits = (s: string) => s.replace(/[၀-၉]/g, (d) => String(d.charCodeAt(0) - 0x1040)).replace(/[^\d+]/g, "");

export async function importCustomers(opts: { shopId: string; sheet: Sheet; update: boolean; commit: boolean }): Promise<ImportSummary> {
  const { shopId, sheet } = opts;
  const col = mapColumns(sheet.head, ALIASES);
  const known = new Set(Object.values(col));
  const unknownColumns = sheet.head.filter((h, i) => h && h !== "#" && !known.has(i));
  if (col.name === undefined) return { add: 0, update: 0, skip: 0, problems: [{ line: 1, msg: "“နာမည်” ကော်လံ မတွေ့ပါ။ Template ရဲ့ ခေါင်းစဉ် အတိုင်း ထားပါ။" }], sample: [], unknownColumns };

  const existing = await db.select({ id: customer.id, name: customer.name, phone: customer.phone, address: customer.address, note: customer.note }).from(customer).where(eq(customer.shopId, shopId));
  const byPhone = new Map(existing.filter((c) => c.phone).map((c) => [c.phone!, c]));
  const byName = new Map(existing.filter((c) => !c.phone).map((c) => [c.name.toLowerCase(), c]));

  const problems: { line: number; msg: string }[] = [];
  const rows: ImportRow[] = [];
  const adds: { name: string; phone: string | null; address: string | null; note: string | null }[] = [];
  const updates: { id: string; set: Partial<{ name: string; address: string; note: string }> }[] = [];
  const seen = new Set<string>();

  for (const { line, cells } of sheet.rows) {
    const cell = (f: F) => (col[f] === undefined ? "" : (cells[col[f]!] ?? "").trim());
    const name = cell("name").replace(/\s+/g, " ").slice(0, 80);
    if (!name) {
      problems.push({ line, msg: "နာမည် မပါပါ။" });
      continue;
    }
    const phone = digits(cell("phone")).slice(0, 20) || null;
    if (phone && phone.replace("+", "").length < 6) {
      problems.push({ line, msg: `${name}: ဖုန်းနံပါတ် မှန်အောင် ထည့်ပါ။` });
      continue;
    }
    const dupKey = phone ? `p:${phone}` : `n:${name.toLowerCase()}`;
    if (seen.has(dupKey)) {
      problems.push({ line, msg: `${name}: ဖိုင်ထဲမှာ ထပ်နေပါတယ်။` });
      continue;
    }
    seen.add(dupKey);
    const address = cell("address").slice(0, 300);
    const note = cell("note").slice(0, 300);

    const match = (phone && byPhone.get(phone)) || (!phone && byName.get(name.toLowerCase())) || null;
    if (match) {
      if (!opts.update) {
        rows.push({ line, name, action: "skip", detail: "ရှိပြီးသား (update မလုပ်ဘူး ရွေးထား)" });
        continue;
      }
      const set: Partial<{ name: string; address: string; note: string }> = {};
      if (name !== match.name) set.name = name;
      if (address && address !== match.address) set.address = address;
      if (note && note !== match.note) set.note = note;
      if (!Object.keys(set).length) {
        rows.push({ line, name, action: "skip", detail: "အပြောင်းအလဲ မရှိ" });
        continue;
      }
      updates.push({ id: match.id, set });
      rows.push({ line, name, action: "update", detail: [set.name ? `နာမည် ${match.name} → ${name}` : "", set.address ? "လိပ်စာ" : "", set.note ? "မှတ်ချက်" : ""].filter(Boolean).join(" · ") });
    } else {
      adds.push({ name, phone, address: address || null, note: note || null });
      rows.push({ line, name, action: "add", detail: phone ?? "ဖုန်း မပါ" });
    }
  }

  const summary: ImportSummary = {
    add: adds.length,
    update: updates.length,
    skip: rows.filter((r) => r.action === "skip").length,
    problems,
    sample: rows.slice(0, 60),
    unknownColumns,
  };
  if (!opts.commit || (!adds.length && !updates.length)) return summary;

  await db.transaction(async (tx) => {
    for (let i = 0; i < adds.length; i += 500) await tx.insert(customer).values(adds.slice(i, i + 500).map((a) => ({ ...a, shopId })));
    for (const u of updates) await tx.update(customer).set(u.set).where(eq(customer.id, u.id));
  });
  return summary;
}
