/**
 * Sample data for one real owner's shops (main shop + every branch), so the
 * dashboard, reports, Excel / PDF exports and the branch comparison have
 * something to show.
 *
 *   npm run db:seed:shop -- --email owner@example.com           add data
 *   npm run db:seed:shop -- --email owner@example.com --clear   remove it
 *
 * Adds per shop: categories, retail products (prices, costs, stock, pack
 * units, pictures), staff, customers and ~60 days of orders with lines,
 * payments, discounts and credit (part of it paid back). Branches get the same
 * catalogue as the main shop (their own rows, own stock) and fewer orders.
 *
 * Adding refuses to touch a shop that already has products or orders.
 * --clear deletes ALL products, orders, payments, customers, staff and stock
 * history of that owner's shops — only use it before the shop goes live.
 * Staff PINs are printed once so the PIN login can be tried.
 */
import { randomBytes, scryptSync } from "node:crypto";
import { and, asc, count, eq, inArray, sql } from "drizzle-orm";
import { db } from "../lib/db";
import { auditLog } from "../lib/db/admin-schema";
import { user } from "../lib/db/auth-schema";
import { catalogItem, category, customer, itemUnit, optionSet, payment, sale, saleItem, stockMove, type PaymentMethod } from "../lib/db/catalog-schema";
import { staff, staffSession } from "../lib/db/admin-schema";
import { shop } from "../lib/db/shop-schema";

const DAY = 86_400_000;
const YANGON = 6.5 * 3_600_000;
const DAYS_BACK = 60;

// name, price, category, unit, photo
const PRODUCTS: [string, number, string, string, string][] = [
  ["Coca-Cola 1.25L", 1800, "အချိုရည်", "ပုလင်း", "coke"],
  ["ရေသန့် 1L", 500, "အချိုရည်", "ပုလင်း", "water"],
  ["Energy drink", 1500, "အချိုရည်", "ဘူး", "energy"],
  ["ကော်ဖီမစ် (၃၀ ထုပ်)", 6200, "ကော်ဖီ / လက်ဖက်ရည်", "ထုပ်", "coffee"],
  ["နို့ဆီ", 2300, "စားသောက်ကုန်", "ဘူး", "milk"],
  ["ခေါက်ဆွဲ", 700, "စားသောက်ကုန်", "ထုပ်", "noodles"],
  ["ဆန် ၁ ပြည်", 9800, "စားသောက်ကုန်", "ပြည်", "rice"],
  ["စားသုံးဆီ", 8500, "စားသောက်ကုန်", "ပုလင်း", "oil"],
  ["ဆား", 600, "စားသောက်ကုန်", "ထုပ်", "salt"],
  ["သကြား", 2800, "စားသောက်ကုန်", "ထုပ်", "sugar"],
  ["ကြက်ဥ (၁၀ လုံး)", 3800, "စားသောက်ကုန်", "ကတ်", "eggs"],
  ["ပေါင်မုန့်", 2300, "မုန့်", "ထုပ်", "bread"],
  ["ဘီစကွတ်", 1500, "မုန့်", "ထုပ်", "biscuit"],
  ["အာလူးကြော်", 1000, "မုန့်", "ထုပ်", "chips"],
  ["ဆပ်ပြာ", 1200, "အိမ်သုံး", "ခု", "soap"],
  ["သွားတိုက်ဆေး", 2500, "အိမ်သုံး", "ဘူး", "toothpaste"],
  ["ဆံပင်ဆေးရည်", 4200, "အိမ်သုံး", "ပုလင်း", "haircare"],
  ["တစ်ရှူး", 1600, "အိမ်သုံး", "ထုပ်", "tissue"],
  ["ဖုန်းအားသွင်းကြိုး", 3500, "လျှပ်စစ်ပစ္စည်း", "ခု", "cable"],
  ["ဓာတ်ခဲ", 1200, "လျှပ်စစ်ပစ္စည်း", "စုံ", "battery"],
];
const PACKS: Record<string, [string, number][]> = {
  "Coca-Cola 1.25L": [["ဖာ", 12]],
  "ရေသန့် 1L": [["ဖာ", 12]],
  "Energy drink": [["ကတ်", 6], ["ဖာ", 24]],
  "ခေါက်ဆွဲ": [["ဖာ", 30]],
  "ဆပ်ပြာ": [["ဒါဇင်", 12]],
};
const STAFF = [
  ["မသန္တာ", "manager"],
  ["ကိုဝေယံ", "cashier"],
  ["မနှင်းဆီ", "cashier"],
  ["ကိုမင်းထက်", "manager"],
  ["မဖြူဖြူ", "cashier"],
  ["ကိုရဲနိုင်", "cashier"],
  ["မစုမြတ်", "cashier"],
] as const;
const CUSTOMERS = [
  "ဦးအောင်မြင့်", "ဒေါ်စန်းစန်း", "ကိုဇော်မင်း", "မခိုင်ခိုင်", "ဦးတင်မောင်", "ဒေါ်နီနီ", "ကိုထက်ပိုင်", "မယုယု",
  "ဦးကျော်စွာ", "ဒေါ်မာမာ", "ကိုနေလင်း", "မဝါဝါ", "ဦးသန်းထွန်း", "ဒေါ်ချိုချို", "ကိုဖြိုး", "မသဉ္ဇာ",
];
const METHODS: [PaymentMethod, number][] = [["cash", 0.55], ["kbzpay", 0.25], ["wavepay", 0.12], ["ayapay", 0.05], ["bank", 0.03]];

/** Small deterministic PRNG so a reseed gives the same picture. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Same "salt:hash" format as lib/pin.ts (server-only, so not importable here). */
function hashPinSync(pin: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${scryptSync(pin, salt, 32).toString("hex")}`;
}
async function insertAll<T>(rows: T[], run: (part: T[]) => Promise<unknown>, size = 500) {
  for (let i = 0; i < rows.length; i += size) await run(rows.slice(i, i + size));
}

async function ownerShops(email: string) {
  const rows = await db
    .select({ shop })
    .from(shop)
    .innerJoin(user, eq(shop.ownerId, user.id))
    .where(sql`lower(${user.email}) = ${email.toLowerCase()}`)
    .orderBy(sql`${shop.parentId} is not null`, asc(shop.createdAt));
  return rows.map((r) => r.shop);
}

async function clear(shops: { id: string; name: string }[]) {
  const ids = shops.map((s) => s.id);
  const sales = await db.delete(sale).where(inArray(sale.shopId, ids)).returning({ id: sale.id });
  await db.delete(payment).where(inArray(payment.shopId, ids));
  await db.delete(stockMove).where(inArray(stockMove.shopId, ids));
  const items = await db.delete(catalogItem).where(inArray(catalogItem.shopId, ids)).returning({ id: catalogItem.id });
  await db.delete(category).where(inArray(category.shopId, ids));
  await db.delete(optionSet).where(inArray(optionSet.shopId, ids));
  const people = await db.delete(customer).where(inArray(customer.shopId, ids)).returning({ id: customer.id });
  await db.delete(staffSession).where(inArray(staffSession.shopId, ids));
  const team = await db.delete(staff).where(inArray(staff.shopId, ids)).returning({ id: staff.id });
  console.log(`Cleared ${shops.length} shops: ${sales.length} orders, ${items.length} items, ${people.length} customers, ${team.length} staff.`);
}

async function seedShop(s: typeof shop.$inferSelect, index: number, usedPins: Set<string>) {
  const main = !s.parentId;
  const r = rng(77_000 + index * 101);
  const now = Date.now();

  /* catalogue */
  const cats = await db
    .insert(category)
    .values([...new Set(PRODUCTS.map((p) => p[2]))].map((name) => ({ shopId: s.id, name })))
    .returning();
  const items = await db
    .insert(catalogItem)
    .values(
      PRODUCTS.map(([name, price, cat, unit, photo], k) => ({
        shopId: s.id,
        kind: "product" as const,
        name,
        price,
        cost: Math.round((price * (0.6 + r() * 0.2)) / 50) * 50,
        stock: k % 7 === 3 ? Math.floor(r() * 5) : Math.round((main ? 60 : 30) + r() * (main ? 120 : 60)),
        lowStockAt: 5,
        unit,
        categoryId: cats.find((c) => c.name === cat)?.id ?? null,
        barcode: `88${String(400000 + k * 137).padStart(6, "0")}${index}`,
        imageUrl: `/products/photos/${photo}.jpg`,
      })),
    )
    .returning();
  const units = items.flatMap((it) =>
    (PACKS[it.name] ?? []).map(([name, factor], sort) => ({
      itemId: it.id,
      shopId: s.id,
      name,
      factor,
      sort,
      price: Math.round((it.price * factor * (sort ? 0.92 : 0.95)) / 50) * 50,
    })),
  );
  if (units.length) await db.insert(itemUnit).values(units);

  /* staff — PINs unique across the owner's shops */
  const team = STAFF.slice(main ? 0 : 3, main ? 3 : 5 + (index > 1 ? 1 : 0));
  const pins: string[] = [];
  const staffRows = await db
    .insert(staff)
    .values(
      team.map(([name, role]) => {
        let pin = "";
        do pin = String(100000 + Math.floor(Math.random() * 900000));
        while (usedPins.has(pin));
        usedPins.add(pin);
        pins.push(`${name} (${role}) ${pin}`);
        return { shopId: s.id, name, role, status: "active" as const, pinHash: hashPinSync(pin), createdAt: new Date(now - DAYS_BACK * DAY) };
      }),
    )
    .returning({ id: staff.id });

  /* customers */
  const people = await db
    .insert(customer)
    .values(
      CUSTOMERS.slice(main ? 0 : 6, main ? 12 : 14).map((name) => ({
        shopId: s.id,
        name,
        phone: `09${String(Math.floor(400_000_000 + r() * 599_999_999)).slice(0, 9)}`,
        createdAt: new Date(now - (DAYS_BACK - r() * 20) * DAY),
      })),
    )
    .returning({ id: customer.id });

  /* orders */
  const ranked = [...items].sort(() => r() - 0.5);
  const pickItem = () => ranked[Math.floor(ranked.length * Math.pow(r(), 1.7))];
  const method = () => {
    let x = r();
    for (const [m, w] of METHODS) if ((x -= w) < 0) return m;
    return "cash" as PaymentMethod;
  };
  const sales: (typeof sale.$inferInsert)[] = [];
  const lines: (typeof saleItem.$inferInsert)[] = [];
  const pays: (typeof payment.$inferInsert)[] = [];
  let credit = 0;
  const start = Math.floor((now - DAYS_BACK * DAY + YANGON) / DAY) * DAY - YANGON;
  for (let day = start; day < now; day += DAY) {
    const weekend = [0, 6].includes(new Date(day + YANGON).getUTCDay());
    // A gentle upward trend over the period, busier weekends.
    const trend = 0.75 + 0.5 * ((day - start) / (DAYS_BACK * DAY));
    const perDay = Math.round((main ? 11 : 6) * trend * (weekend ? 1.35 : 1) * (0.6 + r() * 0.8));
    for (let k = 0; k < perDay; k++) {
      const at = day + (7.5 + r() * 13) * 3_600_000; // 7:30am–8:30pm
      if (at > now) continue;
      const saleId = crypto.randomUUID();
      const picked = new Map<string, (typeof items)[number]>();
      for (let j = 0, n = 1 + Math.floor(r() * r() * 5); j < n; j++) {
        const it = pickItem();
        picked.set(it.id, it);
      }
      let gross = 0;
      let cost = 0;
      let qtyAll = 0;
      for (const it of picked.values()) {
        const qty = 1 + Math.floor(r() * r() * 4);
        lines.push({ saleId, shopId: s.id, itemId: it.id, name: it.name, qty, price: it.price, cost: it.cost });
        gross += it.price * qty;
        cost += it.cost * qty;
        qtyAll += qty;
      }
      const discount = gross > 15_000 && r() < 0.25 ? Math.round((gross * 0.05) / 100) * 100 : 0;
      const total = gross - discount;
      const who = r() < 0.4 ? people[Math.floor(r() * people.length)] : null;
      const due = who && r() < 0.14 ? (r() < 0.5 ? total : Math.round(total / 2 / 100) * 100) : 0;
      sales.push({
        id: saleId,
        shopId: s.id,
        customerId: who?.id ?? null,
        staffId: staffRows[Math.floor(r() * staffRows.length)]?.id ?? null,
        total,
        discount,
        cost,
        due,
        dueAt: due ? new Date(at + (r() < 0.5 ? 7 : 14) * DAY) : null,
        itemCount: qtyAll,
        createdAt: new Date(at),
      });
      if (total - due > 0) pays.push({ shopId: s.id, saleId, customerId: who?.id ?? null, method: method(), amount: total - due, kind: "sale", createdAt: new Date(at) });
      if (due) {
        credit++;
        // Most credit older than ten days has been paid back since.
        const back = at + (3 + r() * 12) * DAY;
        if (now - at > 10 * DAY && r() < 0.6 && back < now) {
          pays.push({ shopId: s.id, saleId, customerId: who!.id, method: r() < 0.6 ? "cash" : "kbzpay", amount: due, kind: "repay", repayId: crypto.randomUUID(), createdAt: new Date(back) });
          sales[sales.length - 1].due = 0;
          sales[sales.length - 1].dueAt = null;
        }
      }
    }
  }
  await insertAll(sales, (p) => db.insert(sale).values(p));
  await insertAll(lines, (p) => db.insert(saleItem).values(p), 1000);
  await insertAll(pays, (p) => db.insert(payment).values(p), 1000);
  await db.insert(auditLog).values({ shopId: s.id, actorId: null, actorName: "EasyPOS (sample data)", action: "shop.updated", detail: { fields: "sample data" } });

  console.log(`${main ? "Main" : "Branch"} "${s.name}": ${items.length} items, ${units.length} pack units, ${staffRows.length} staff, ${people.length} customers, ${sales.length} orders (${credit} on credit).`);
  console.log(`  Staff PINs: ${pins.join(" · ")}`);
}

async function main() {
  const i = process.argv.indexOf("--email");
  const email = i > 0 ? process.argv[i + 1] : "";
  if (!email) throw new Error("Pass --email <owner email>");
  const shops = await ownerShops(email);
  if (!shops.length) throw new Error(`No shop for ${email}`);
  if (process.argv.includes("--clear")) return clear(shops);

  const ids = shops.map((s) => s.id);
  const [[items], [orders]] = await Promise.all([
    db.select({ n: count() }).from(catalogItem).where(inArray(catalogItem.shopId, ids)),
    db.select({ n: count() }).from(sale).where(and(inArray(sale.shopId, ids))),
  ]);
  if (items.n || orders.n) throw new Error(`These shops already have ${items.n} items and ${orders.n} orders — not touching them. (--clear wipes them first.)`);
  const currencies = new Set(shops.map((s) => (s.settings as { currency?: string })?.currency ?? "MMK"));
  if ([...currencies].some((c) => c !== "MMK")) throw new Error("Sample prices are in kyat; these shops use another currency.");

  const usedPins = new Set<string>();
  for (const [k, s] of shops.entries()) await seedShop(s, k, usedPins);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
