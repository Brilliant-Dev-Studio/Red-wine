/**
 * Demo data for the admin dashboard: shops with their owner logins, spread
 * over the last 30 days.
 *
 *   npm run db:seed          add the demo shops, their products/services,
 *                            staff, customers and orders with line items and
 *                            payments (each part skips shops that have it)
 *   npm run db:seed:clear    remove them again
 *
 * Every demo owner's email ends in SEED_DOMAIN, so the demo data can always be
 * told apart from real shops and removed without touching them. Owners get a
 * random password nobody knows — these accounts are for display, not login —
 * except DEMO_LOGIN, whose password is SEED_DEMO_PASSWORD (or a random one
 * printed once) so the shop app can be tried with data in it.
 */
import { randomBytes, scryptSync } from "node:crypto";
import { eq, inArray, like, sql } from "drizzle-orm";
import { auth } from "../lib/auth";
import { db } from "../lib/db";
import {
  auditLog,
  catalogItem,
  category,
  customer,
  itemUnit,
  itemVariant,
  payment,
  sale,
  saleItem,
  shop,
  shopNote,
  staff,
  user,
  type BusinessType,
  type ItemKind,
  type PaymentMethod,
  type ShopStatus,
  type StaffRole,
} from "../lib/db/schema";

const SEED_DOMAIN = "@seed.easypos.example";
const DEMO_LOGIN = `demo${SEED_DOMAIN}`;
const DAY = 86_400_000;

/** How busy a demo shop looks (catalogue, staff, sales). */
type Size = "small" | "medium" | "large";

// name, type, size, status, days ago, owner
const SHOPS: [string, BusinessType, Size, ShopStatus, number, string][] = [
  ["ရွှေ ကုန်စုံ", "retail", "small", "demo", 1, "ဒေါ်ခင်"],
  ["Myat Mon Barber", "service", "medium", "active", 2, "ကိုမြတ်"],
  ["Nwe Fashion", "online", "medium", "demo", 2, "မနွယ်"],
  ["Phone Zone", "retail", "large", "active", 4, "ကိုဇော်"],
  ["Golden Spa", "service", "medium", "active", 5, "မသီတာ"],
  ["Hla Cosmetics", "online", "small", "active", 7, "မလှ"],
  ["Kyaw Mart", "retail", "small", "suspended", 8, "ကိုကျော်"],
  ["Aung Mobile", "retail", "medium", "active", 9, "ကိုအောင်"],
  ["Thida Bakery", "retail", "small", "active", 11, "မသီတာ"],
  ["Yangon Nail Studio", "service", "small", "demo", 12, "မနှင်း"],
  ["Shwe Online Shop", "online", "large", "active", 14, "မရွှေ"],
  ["Mandalay Book Store", "retail", "medium", "active", 15, "ဦးမောင်"],
  ["Pyae Tailor", "service", "small", "active", 17, "ကိုပြည့်"],
  ["Lucky Live Shop", "online", "medium", "active", 19, "မမိုး"],
  ["Ko Ko Repair", "service", "medium", "suspended", 21, "ကိုကို"],
  ["May Flower Shop", "online", "small", "active", 24, "မမေ"],
  ["Diamond Pharmacy", "retail", "large", "active", 26, "ဦးဝင်း"],
  ["Smile Dental Care", "service", "large", "active", 28, "ဒေါက်တာနီလာ"],
];
const LOGIN_SHOP = "EasyPOS Demo ကုန်စုံ";
const SIZE_OF = new Map<string, Size>([...SHOPS.map(([name, , size]) => [name, size] as const), [LOGIN_SHOP, "large"]]);
const sizeOf = (name: string): Size => SIZE_OF.get(name) ?? "medium";

async function clear() {
  const owners = await db.select({ id: user.id }).from(user).where(like(user.email, `%${SEED_DOMAIN}`));
  const ids = owners.map((o) => o.id);
  if (ids.length === 0) return { shops: 0, users: 0 };
  const s = await db.delete(shop).where(inArray(shop.ownerId, ids)).returning({ id: shop.id });
  const u = await db.delete(user).where(inArray(user.id, ids)).returning({ id: user.id });
  return { shops: s.length, users: u.length };
}

async function seed() {
  await seedLoginShop();
  const existing = await db.select({ id: user.id }).from(user).where(like(user.email, `owner-%${SEED_DOMAIN}`)).limit(1);
  if (existing.length) return console.log("Demo shops are already there.");

  for (const [i, [name, businessType, , status, daysAgo, ownerName]] of SHOPS.entries()) {
    const { user: owner } = await auth.api.createUser({
      body: {
        email: `owner-${String(i + 1).padStart(2, "0")}${SEED_DOMAIN}`,
        name: ownerName,
        password: randomBytes(16).toString("hex"),
        role: "user",
      },
    });
    // Spread within the day too, so the per-day chart isn't all at midnight.
    const createdAt = new Date(Date.now() - daysAgo * DAY - (i % 5) * 3_600_000);
    await db.insert(shop).values({
      name,
      businessType,
      status,
      ownerId: owner.id,
      createdAt,
      trialEndsAt: status === "demo" ? new Date(createdAt.getTime() + 5 * 86_400_000) : null,
    });
    if (status === "suspended") {
      await db.update(user).set({ banned: true, banReason: "Demo data: suspended shop" }).where(inArray(user.id, [owner.id]));
    }
  }
  console.log(`Added ${SHOPS.length} demo shops.`);
}

/** A demo shop whose owner can actually sign in at /login. */
async function seedLoginShop() {
  const [found] = await db.select({ id: user.id }).from(user).where(eq(user.email, DEMO_LOGIN)).limit(1);
  if (found) return;
  const password = process.env.SEED_DEMO_PASSWORD || randomBytes(6).toString("base64url");
  const { user: owner } = await auth.api.createUser({ body: { email: DEMO_LOGIN, name: "ဒေါ်မြင့်မြင့်", password, role: "user" } });
  await db.insert(shop).values({
    name: LOGIN_SHOP,
    businessType: "retail",
    status: "active",
    ownerId: owner.id,
    address: "အမှတ် ၁၂၊ ဗိုလ်ချုပ်လမ်း၊ ရန်ကုန်",
    createdAt: new Date(Date.now() - 45 * DAY),
  });
  console.log(`Demo login shop: ${DEMO_LOGIN} / ${password}`);
}

/* ---------- products, services and orders for the demo shops ---------- */

const PRODUCTS: Record<BusinessType, [string, number][]> = {
  retail: [["Coca-Cola 1.25L", 1800], ["ရေသန့် 1L", 500], ["ကော်ဖီမစ် (၃၀ ထုပ်)", 6200], ["ခေါက်ဆွဲ", 700], ["ဆပ်ပြာ", 1200], ["သွားတိုက်ဆေး", 2500], ["ဆန် ၁ ပြည်", 9800], ["စားသုံးဆီ", 8500], ["ဆား", 600], ["သကြား", 2800], ["နို့ဆီ", 2300], ["ပေါင်မုန့်", 2300], ["ဘီစကွတ်", 1500], ["ကြက်ဥ (၁၀ လုံး)", 3800], ["အာလူးကြော်", 1000], ["Energy drink", 1500], ["ဆံပင်ဆေးရည်", 4200], ["တစ်ရှူး", 1600], ["ဖုန်းအားသွင်းကြိုး", 3500], ["ဓာတ်ခဲ", 1200]],
  online: [["အင်္ကျီ (L)", 16000], ["ဘောင်းဘီ", 22000], ["မိတ်ကပ် set", 18500], ["နားကြပ် Bluetooth", 25000], ["ဖုန်းကာဗာ", 6000], ["ဖိနပ်", 28000], ["လက်ကိုင်အိတ်", 32000], ["နာရီ", 45000], ["ဦးထုပ်", 9000], ["နှုတ်ခမ်းနီ", 7500], ["ရေမွှေး", 38000], ["ကလေးအဝတ်", 12000], ["Power bank", 27000], ["မျက်မှန်", 15000], ["ခါးပတ်", 11000]],
  service: [["Hair wax 100g", 8500], ["Shampoo", 6500], ["Conditioner", 7000], ["မျက်နှာ cream", 12000], ["လက်သည်းဆိုးဆေး", 3500]],
};
const SERVICES: [string, number][] = [
  ["ဆံပင်ညှပ်", 5000], ["မုတ်ဆိတ်ရိတ်", 2500], ["ခေါင်းလျှော်", 3000], ["ဆံပင်ဆေးဆိုး", 18000], ["ခေါင်းနှိပ်", 6000],
  ["Facial", 15000], ["လက်သည်း / ခြေသည်း", 8000], ["Spa massage ၁ နာရီ", 25000], ["ဖုန်း screen လဲ", 45000], ["ဖုန်း software", 10000],
  ["သွားစစ်ဆေးခ", 15000], ["သွားသန့်စင်", 30000], ["အင်္ကျီချုပ်", 18000], ["ပြုပြင်ခ", 12000],
];

/** Small deterministic PRNG so every reseed gives the same picture. */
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

async function seedShops() {
  return db
    .select({ id: shop.id, name: shop.name, businessType: shop.businessType, status: shop.status, createdAt: shop.createdAt })
    .from(shop)
    .innerJoin(user, eq(shop.ownerId, user.id))
    .where(like(user.email, `%${SEED_DOMAIN}`))
    .orderBy(shop.createdAt);
}

/** Shop ids (of `ids`) that already have rows in `table`. */
async function having(table: typeof catalogItem | typeof staff | typeof saleItem, ids: string[]) {
  if (!ids.length) return new Set<string>();
  const rows = await db.selectDistinct({ id: table.shopId }).from(table).where(inArray(table.shopId, ids));
  return new Set(rows.map((r) => r.id));
}

async function seedActivity() {
  const all = await seedShops();
  const done = await having(catalogItem, all.map((s) => s.id));
  const shops = all.filter((s) => !done.has(s.id));
  if (!shops.length) return;

  let items = 0;
  for (const s of shops) {
    const r = rng(1000 + all.indexOf(s));
    const size = { small: 0.6, medium: 1, large: 1.6 }[sizeOf(s.name)] * (0.6 + r() * 0.8);
    const rows: (typeof catalogItem.$inferInsert)[] = [];
    const pick = (list: [string, number][], k: number) => [...list].sort(() => r() - 0.5).slice(0, Math.min(k, list.length));
    const nProducts = Math.round((s.businessType === "service" ? 3 : 8) * size + r() * (s.businessType === "service" ? 3 : 10));
    for (const [name, price] of pick(PRODUCTS[s.businessType], nProducts)) rows.push(product(s.id, name, price, r));
    if (s.businessType === "service") {
      for (const [name, price] of pick(SERVICES, Math.round(4 * size + r() * 5))) {
        rows.push({ shopId: s.id, kind: "service" as ItemKind, name, price, cost: Math.round((price * (0.05 + r() * 0.15)) / 50) * 50, stock: null });
      }
    }
    await db.insert(catalogItem).values(rows);
    items += rows.length;
  }
  console.log(`Added ${items} products/services to ${shops.length} demo shops.`);
}

/** A stocked product: cost 55–80% of price, about one in five running low. */
function product(shopId: string, name: string, price: number, r: () => number): typeof catalogItem.$inferInsert {
  return {
    shopId,
    kind: "product",
    name,
    price,
    cost: Math.round((price * (0.55 + r() * 0.25)) / 50) * 50,
    stock: r() < 0.2 ? Math.floor(r() * 5) : 8 + Math.floor(r() * 90),
    lowStockAt: 5,
  };
}

/* ---------- staff, history and notes for the demo shops ---------- */

const STAFF_NAMES = ["မသန္တာ", "ကိုဝေယံ", "မနှင်းဆီ", "ကိုမင်းထက်", "မဖြူဖြူ", "ကိုရဲနိုင်", "မစုမြတ်", "ကိုသူရ", "မအိအိ", "ကိုလင်းလင်း"];

/** Same "salt:hash" format as lib/pin.ts (which is server-only, so not importable here). */
function hashPinSync(pin: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${scryptSync(pin, salt, 32).toString("hex")}`;
}

async function seedPeople() {
  const all = await seedShops();
  const done = await having(staff, all.map((s) => s.id));
  const shops = all.filter((s) => !done.has(s.id));
  if (!shops.length) return;

  const actor = { actorId: null, actorName: "EasyPOS (demo data)" };
  let people = 0;
  for (const s of shops) {
    const i = all.indexOf(s);
    const r = rng(5000 + i);
    const k = { small: 1, medium: 2, large: 4 }[sizeOf(s.name)] + Math.floor(r() * 2);
    const rows = Array.from({ length: k }, (_, j) => {
      const role: StaffRole = j === 0 && sizeOf(s.name) !== "small" ? "manager" : "cashier";
      const joined = new Date(s.createdAt.getTime() + (j + 1) * 3_600_000 * (2 + r() * 20));
      return {
        shopId: s.id,
        name: STAFF_NAMES[(i * 3 + j) % STAFF_NAMES.length],
        role,
        status: (j === k - 1 && r() < 0.25 ? "disabled" : "active") as "active" | "disabled",
        pinHash: hashPinSync(String(Math.floor(r() * 1_000_000)).padStart(6, "0")),
        lastLoginAt: s.status === "suspended" ? new Date(Date.now() - 8 * DAY) : new Date(Date.now() - r() * 3 * DAY),
        createdAt: joined,
      };
    });
    await db.insert(staff).values(rows);
    people += rows.length;

    const log: (typeof auditLog.$inferInsert)[] = [
      { ...actor, shopId: s.id, action: "shop.created", detail: { status: s.status === "active" ? "active" : "demo" }, createdAt: s.createdAt },
      ...rows.map((m) => ({ shopId: s.id, actorId: null, actorName: "ဆိုင်ရှင်", action: "staff.added", detail: { staff: m.name }, createdAt: m.createdAt })),
    ];
    if (s.status === "suspended") log.push({ ...actor, shopId: s.id, action: "shop.suspended", createdAt: new Date(Date.now() - 7 * 86_400_000) });
    await db.insert(auditLog).values(log);

    if (i % 4 === 0) {
      await db.insert(shopNote).values({
        shopId: s.id,
        authorId: null,
        authorName: "EasyPOS (demo data)",
        body: s.status === "suspended" ? "လစဉ်ကြေး မပေးရသေးလို့ ပိတ်ထားတယ်။ ဖုန်းဆက်ပြီး သတိပေးပြီးပြီ။" : "Printer ချိတ်ပုံ ဖုန်းနဲ့ ရှင်းပြပေးခဲ့တယ်။",
        createdAt: new Date(s.createdAt.getTime() + 86_400_000),
      });
    }
  }
  console.log(`Added ${people} staff, history and notes to ${shops.length} demo shops.`);
}

/* ---------- customers, orders, line items, payments and credit ---------- */

const CUSTOMERS = [
  "ဦးအောင်မြင့်", "ဒေါ်စန်းစန်း", "ကိုဇော်မင်း", "မခိုင်ခိုင်", "ဦးတင်မောင်", "ဒေါ်နီနီ", "ကိုထက်ပိုင်", "မယုယု",
  "ဦးကျော်စွာ", "ဒေါ်မာမာ", "ကိုနေလင်း", "မဝါဝါ", "ဦးသန်းထွန်း", "ဒေါ်ချိုချို", "ကိုဖြိုး", "မသဉ္ဇာ",
];
const METHODS: [PaymentMethod, number][] = [["cash", 0.55], ["kbzpay", 0.25], ["wavepay", 0.12], ["ayapay", 0.05], ["bank", 0.03]];
const YANGON = 6.5 * 3_600_000;

/**
 * Orders with real lines for every demo shop that has none yet. Older demo
 * orders without lines are replaced so totals, cost and profit agree.
 */
async function seedCommerce() {
  const all = await seedShops();
  const done = await having(saleItem, all.map((s) => s.id));
  const shops = all.filter((s) => !done.has(s.id));
  if (!shops.length) return;
  const ids = shops.map((s) => s.id);

  // Products seeded before cost/stock existed get them now.
  await db.execute(sql`
    update catalog_item set
      cost = round(price * (0.55 + random() * 0.25) / 50) * 50,
      stock = case when random() < 0.2 then floor(random() * 5) else 8 + floor(random() * 90) end
    where kind = 'product' and cost = 0 and ${inArray(catalogItem.shopId, ids)}`);
  await db.execute(sql`
    update catalog_item set cost = round(price * (0.05 + random() * 0.15) / 50) * 50
    where kind = 'service' and cost = 0 and ${inArray(catalogItem.shopId, ids)}`);
  await db.delete(sale).where(inArray(sale.shopId, ids));
  await db.delete(customer).where(inArray(customer.shopId, ids));

  const [items, people] = await Promise.all([
    db.select().from(catalogItem).where(inArray(catalogItem.shopId, ids)),
    db.select({ id: staff.id, shopId: staff.shopId }).from(staff).where(inArray(staff.shopId, ids)),
  ]);

  const now = Date.now();
  let nOrders = 0;
  let nCredit = 0;
  for (const s of shops) {
    const i = all.indexOf(s);
    const r = rng(9000 + i);
    const menu = items.filter((x) => x.shopId === s.id);
    if (!menu.length) continue;
    const cashiers = people.filter((p) => p.shopId === s.id);
    const size = { small: 0.6, medium: 1, large: 1.6 }[sizeOf(s.name)] * (0.7 + r() * 0.6);

    const customers = CUSTOMERS.slice(0, 6 + Math.floor(r() * 10)).map((name, k) => ({
      id: crypto.randomUUID(),
      shopId: s.id,
      name: CUSTOMERS[(k + i) % CUSTOMERS.length] ?? name,
      phone: `09${String(Math.floor(400_000_000 + r() * 599_999_999)).slice(0, 9)}`,
      createdAt: new Date(s.createdAt.getTime() + r() * 5 * DAY),
    }));
    await db.insert(customer).values(customers);

    // A few best sellers: earlier items in this shuffled menu are picked more.
    const ranked = [...menu].sort(() => r() - 0.5);
    const pickItem = () => ranked[Math.floor(ranked.length * Math.pow(r(), 1.8))];
    const method = () => {
      let x = r();
      for (const [m, w] of METHODS) if ((x -= w) < 0) return m;
      return "cash" as PaymentMethod;
    };

    const sales: (typeof sale.$inferInsert)[] = [];
    const lines: (typeof saleItem.$inferInsert)[] = [];
    const pays: (typeof payment.$inferInsert)[] = [];
    const stop = s.status === "suspended" ? now - 7 * DAY : now;
    // Yangon midnight of the day the shop opened.
    let day = Math.floor((s.createdAt.getTime() + YANGON) / DAY) * DAY - YANGON;
    for (; day < stop; day += DAY) {
      const perDay = Math.round((s.status === "demo" ? 3 : 9) * size * (0.5 + r()));
      for (let k = 0; k < perDay; k++) {
        const at = day + (8 + r() * 12) * 3_600_000; // 8am–8pm
        if (at > stop || at < s.createdAt.getTime()) continue;
        const saleId = crypto.randomUUID();
        const picked = new Map<string, (typeof menu)[number]>();
        const n = 1 + Math.floor(r() * r() * 4);
        for (let j = 0; j < n; j++) {
          const it = pickItem();
          picked.set(it.id, it);
        }
        let total = 0;
        let cost = 0;
        let count = 0;
        for (const it of picked.values()) {
          const qty = it.kind === "service" ? 1 : 1 + Math.floor(r() * r() * 4);
          lines.push({ saleId, shopId: s.id, itemId: it.id, name: it.name, qty, price: it.price, cost: it.cost });
          total += it.price * qty;
          cost += it.cost * qty;
          count += qty;
        }
        const who = r() < 0.35 ? customers[Math.floor(r() * customers.length)] : null;
        const onCredit = who && r() < 0.15;
        const due = onCredit ? (r() < 0.5 ? total : Math.round(total / 2 / 100) * 100) : 0;
        sales.push({
          id: saleId,
          shopId: s.id,
          customerId: who?.id ?? null,
          staffId: cashiers.length ? cashiers[Math.floor(r() * cashiers.length)].id : null,
          total,
          cost,
          due,
          dueAt: due ? new Date(at + (r() < 0.5 ? 7 : 14) * DAY) : null,
          itemCount: count,
          createdAt: new Date(at),
        });
        if (total - due > 0) pays.push({ shopId: s.id, saleId, customerId: who?.id ?? null, method: method(), amount: total - due, createdAt: new Date(at) });
        if (due) {
          nCredit++;
          // Most credit older than ten days has been paid back since.
          const back = at + (3 + r() * 12) * DAY;
          if (now - at > 10 * DAY && r() < 0.6 && back < now) {
            pays.push({ shopId: s.id, saleId: null, customerId: who!.id, method: r() < 0.6 ? "cash" : "kbzpay", amount: due, createdAt: new Date(back) });
          }
        }
      }
    }
    for (let j = 0; j < sales.length; j += 500) await db.insert(sale).values(sales.slice(j, j + 500));
    for (let j = 0; j < lines.length; j += 1000) await db.insert(saleItem).values(lines.slice(j, j + 1000));
    for (let j = 0; j < pays.length; j += 1000) await db.insert(payment).values(pays.slice(j, j + 1000));
    nOrders += sales.length;
  }
  console.log(`Added ${nOrders} orders (${nCredit} on credit) with lines and payments to ${shops.length} demo shops.`);
}

/* ---------- categories, units, barcodes, variants, service details ---------- */

// name → [category, unit]
const DETAILS: Record<string, [string, string]> = {
  "Coca-Cola 1.25L": ["အချိုရည်", "ပုလင်း"], "ရေသန့် 1L": ["အချိုရည်", "ပုလင်း"], "Energy drink": ["အချိုရည်", "ဘူး"],
  "ကော်ဖီမစ် (၃၀ ထုပ်)": ["ကော်ဖီ / လက်ဖက်ရည်", "ထုပ်"], "နို့ဆီ": ["စားသောက်ကုန်", "ဘူး"], "ခေါက်ဆွဲ": ["စားသောက်ကုန်", "ထုပ်"],
  "ဆန် ၁ ပြည်": ["စားသောက်ကုန်", "ပြည်"], "စားသုံးဆီ": ["စားသောက်ကုန်", "ပုလင်း"], "ဆား": ["စားသောက်ကုန်", "ထုပ်"], "သကြား": ["စားသောက်ကုန်", "ထုပ်"],
  "ပေါင်မုန့်": ["မုန့်", "ထုပ်"], "ဘီစကွတ်": ["မုန့်", "ထုပ်"], "အာလူးကြော်": ["မုန့်", "ထုပ်"], "ကြက်ဥ (၁၀ လုံး)": ["စားသောက်ကုန်", "ကတ်"],
  "ဆပ်ပြာ": ["အိမ်သုံး", "ခု"], "သွားတိုက်ဆေး": ["အိမ်သုံး", "ဘူး"], "ဆံပင်ဆေးရည်": ["အိမ်သုံး", "ပုလင်း"], "တစ်ရှူး": ["အိမ်သုံး", "ထုပ်"],
  "ဖုန်းအားသွင်းကြိုး": ["လျှပ်စစ်ပစ္စည်း", "ခု"], "ဓာတ်ခဲ": ["လျှပ်စစ်ပစ္စည်း", "စုံ"],
  "အင်္ကျီ (L)": ["အဝတ်အထည်", "ထည်"], "ဘောင်းဘီ": ["အဝတ်အထည်", "ထည်"], "ကလေးအဝတ်": ["အဝတ်အထည်", "စုံ"], "ဖိနပ်": ["ဖိနပ် / အိတ်", "ရံ"],
  "လက်ကိုင်အိတ်": ["ဖိနပ် / အိတ်", "ခု"], "ခါးပတ်": ["ဖိနပ် / အိတ်", "ခု"], "ဦးထုပ်": ["ဖိနပ် / အိတ်", "ခု"], "မိတ်ကပ် set": ["အလှကုန်", "စုံ"],
  "နှုတ်ခမ်းနီ": ["အလှကုန်", "ချောင်း"], "ရေမွှေး": ["အလှကုန်", "ပုလင်း"], "နားကြပ် Bluetooth": ["Gadget", "ခု"], "ဖုန်းကာဗာ": ["Gadget", "ခု"],
  "Power bank": ["Gadget", "ခု"], "နာရီ": ["Gadget", "ခု"], "မျက်မှန်": ["Gadget", "ခု"],
  "Hair wax 100g": ["ဆံပင်ထိန်း", "ဗူး"], "Shampoo": ["ဆံပင်ထိန်း", "ပုလင်း"], "Conditioner": ["ဆံပင်ထိန်း", "ပုလင်း"], "မျက်နှာ cream": ["အလှကုန်", "ဗူး"],
  "လက်သည်းဆိုးဆေး": ["အလှကုန်", "ပုလင်း"],
};
const SERVICE_CAT: Record<string, [string, number]> = {
  "ဆံပင်ညှပ်": ["ဆံပင်", 30], "မုတ်ဆိတ်ရိတ်": ["ဆံပင်", 15], "ခေါင်းလျှော်": ["ဆံပင်", 20], "ဆံပင်ဆေးဆိုး": ["ဆံပင်", 90], "ခေါင်းနှိပ်": ["Massage", 30],
  "Facial": ["အလှ", 60], "လက်သည်း / ခြေသည်း": ["အလှ", 45], "Spa massage ၁ နာရီ": ["Massage", 60], "ဖုန်း screen လဲ": ["ပြုပြင်ရေး", 60],
  "ဖုန်း software": ["ပြုပြင်ရေး", 30], "သွားစစ်ဆေးခ": ["သွားဘက်ဆိုင်ရာ", 20], "သွားသန့်စင်": ["သွားဘက်ဆိုင်ရာ", 45], "အင်္ကျီချုပ်": ["အပ်ချုပ်", 120], "ပြုပြင်ခ": ["ပြုပြင်ရေး", 45],
};
// name → [new name, options]
const VARIANTS: Record<string, [string, { name: string; values: string[] }[]]> = {
  "အင်္ကျီ (L)": ["T-shirt အင်္ကျီ", [{ name: "Size", values: ["S", "M", "L", "XL"] }, { name: "အရောင်", values: ["အဖြူ", "အမည်း"] }]],
  "ဘောင်းဘီ": ["Jeans ဘောင်းဘီ", [{ name: "Size", values: ["28", "30", "32", "34"] }]],
  "ဖိနပ်": ["ဖိနပ်", [{ name: "Size", values: ["38", "39", "40", "41", "42"] }]],
  "ကော်ဖီမစ် (၃၀ ထုပ်)": ["ကော်ဖီမစ်", [{ name: "ပမာဏ", values: ["၁၀ ထုပ်", "၃၀ ထုပ်"] }]],
};

async function seedCatalogDetails() {
  const all = await seedShops();
  if (!all.length) return;
  const ids = all.map((s) => s.id);
  const done = new Set((await db.selectDistinct({ id: category.shopId }).from(category).where(inArray(category.shopId, ids))).map((r) => r.id));
  const shops = all.filter((s) => !done.has(s.id));
  if (!shops.length) return;
  const items = await db.select().from(catalogItem).where(inArray(catalogItem.shopId, shops.map((s) => s.id)));

  let nVariants = 0;
  for (const s of shops) {
    const i = all.indexOf(s);
    const r = rng(12000 + i);
    const mine = items.filter((x) => x.shopId === s.id);
    const names = [...new Set(mine.map((x) => (x.kind === "service" ? SERVICE_CAT[x.name]?.[0] : DETAILS[x.name]?.[0])).filter((x): x is string => !!x))];
    const cats = names.length ? await db.insert(category).values(names.map((name) => ({ shopId: s.id, name }))).returning() : [];
    const catId = (n?: string) => cats.find((c) => c.name === n)?.id ?? null;

    for (const [k, it] of mine.entries()) {
      if (it.kind === "service") {
        const [cat, minutes] = SERVICE_CAT[it.name] ?? [undefined, 30];
        await db.update(catalogItem).set({ categoryId: catId(cat), unit: "ကြိမ်", durationMin: minutes, commissionPct: [10, 15, 20][Math.floor(r() * 3)] }).where(eq(catalogItem.id, it.id));
        continue;
      }
      const [cat, unit] = DETAILS[it.name] ?? [undefined, "ခု"];
      const variant = VARIANTS[it.name];
      const patch: Partial<typeof catalogItem.$inferInsert> = {
        categoryId: catId(cat),
        unit,
        barcode: s.businessType === "retail" && !variant ? `885${String(1_000_000_000 + Math.floor(r() * 8_999_999_999)).slice(0, 10)}` : null,
        liveCode: s.businessType === "online" ? `${"ABC"[k % 3]}${10 + k}` : null,
        wholesalePrice: s.businessType === "retail" && r() < 0.4 ? Math.round((it.price * 0.9) / 50) * 50 : null,
        expiresOn: ["ပေါင်မုန့်", "နို့ဆီ", "ကြက်ဥ (၁၀ လုံး)"].includes(it.name) ? new Date(Date.now() + (3 + Math.floor(r() * 60)) * DAY).toISOString().slice(0, 10) : null,
      };
      if (variant) {
        const [name, options] = variant;
        const combos = options.reduce<string[][]>((acc, o) => acc.flatMap((a) => o.values.map((v) => [...a, v])), [[]]);
        const rows = combos.map((values, sort) => ({
          itemId: it.id,
          shopId: s.id,
          values,
          sort,
          price: values.includes("XL") || values.includes("၃၀ ထုပ်") ? it.price + (values.includes("XL") ? 2000 : 0) : values.includes("၁၀ ထုပ်") ? Math.round(it.price / 2.8 / 50) * 50 : null,
          stock: r() < 0.15 ? Math.floor(r() * 3) : 3 + Math.floor(r() * 25),
          barcode: null,
        }));
        await db.insert(itemVariant).values(rows);
        nVariants += rows.length;
        patch.name = name;
        patch.options = options;
        patch.stock = rows.reduce((t, v) => t + v.stock, 0);
      }
      await db.update(catalogItem).set(patch).where(eq(catalogItem.id, it.id));
    }
  }
  console.log(`Added categories, units, barcodes and ${nVariants} variants to ${shops.length} demo shops.`);
}

/* ---------- pack units (ကတ် / ဖာ / ဒါဇင်) ---------- */

// item name → [unit, how many base units][]
const PACKS: Record<string, [string, number][]> = {
  "Coca-Cola 1.25L": [["ဖာ", 12]],
  "ရေသန့် 1L": [["ဖာ", 12]],
  "Energy drink": [["ကတ်", 6], ["ဖာ", 24]],
  "ခေါက်ဆွဲ": [["ဖာ", 30]],
  "ဆပ်ပြာ": [["ဒါဇင်", 12]],
  "ဘီစကွတ်": [["ပုံး", 24]],
  "အာလူးကြော်": [["ဒါဇင်", 12]],
  "သွားတိုက်ဆေး": [["ဒါဇင်", 12]],
  "ဓာတ်ခဲ": [["ကတ်", 10]],
  "ကော်ဖီမစ်": [["ပုံး", 12]],
};

async function seedUnits() {
  const all = await seedShops();
  if (!all.length) return;
  const ids = all.map((s) => s.id);
  const done = new Set((await db.selectDistinct({ id: itemUnit.shopId }).from(itemUnit).where(inArray(itemUnit.shopId, ids))).map((r) => r.id));
  const items = (await db.select().from(catalogItem).where(inArray(catalogItem.shopId, ids))).filter((it) => !done.has(it.shopId) && PACKS[it.name]);
  if (!items.length) return;
  const rows = items.flatMap((it) =>
    PACKS[it.name].map(([name, factor], sort) => ({
      itemId: it.id,
      shopId: it.shopId,
      name,
      factor,
      sort,
      // Bigger packs sell a little cheaper per piece (4–8% off).
      price: Math.round((it.price * factor * (sort ? 0.92 : 0.95)) / 50) * 50,
      barcode: it.barcode ? `${it.barcode.slice(0, -2)}${String(factor).padStart(2, "0")}` : null,
    })),
  );
  // Make sure there's stock worth a few packs.
  for (const it of items) {
    const big = Math.max(...PACKS[it.name].map(([, f]) => f));
    if (!it.options.length && (it.stock ?? 0) < big) await db.update(catalogItem).set({ stock: big * 3 + 5 }).where(eq(catalogItem.id, it.id));
  }
  await db.insert(itemUnit).values(rows);
  console.log(`Added ${rows.length} pack units to ${items.length} demo items.`);
}

/* ---------- dummy product pictures ----------
   Products get a real photo (CC0 / public domain via Openverse, public/products/photos,
   see CREDITS.txt there); services and anything unmatched get a Fluent Emoji 3D
   picture (MIT, public/products/demo). */

const PHOTOS: [string, string][] = [
  ["Coca", "coke"], ["ရေသန့်", "water"], ["ကော်ဖီ", "coffee"], ["ခေါက်ဆွဲ", "noodles"], ["ဆပ်ပြာ", "soap"],
  ["သွားတိုက်ဆေး", "toothpaste"], ["ဆန်", "rice"], ["ဆီ", "oil"], ["ဆား", "salt"], ["သကြား", "sugar"], ["နို့", "milk"],
  ["ပေါင်မုန့်", "bread"], ["ဘီစကွတ်", "biscuit"], ["ကြက်ဥ", "eggs"], ["အာလူး", "chips"], ["Energy", "energy"],
  ["ဆံပင်ဆေးရည်", "haircare"], ["တစ်ရှူး", "tissue"], ["အားသွင်း", "cable"], ["ဓာတ်ခဲ", "battery"], ["အင်္ကျီ", "tshirt"],
  ["ဘောင်းဘီ", "jeans"], ["မိတ်ကပ်", "makeup"], ["နားကြပ်", "earbuds"], ["ဖုန်းကာဗာ", "phonecase"], ["ဖိနပ်", "shoes"],
  ["လက်ကိုင်အိတ်", "handbag"], ["နာရီ", "watch"], ["ဦးထုပ်", "cap"], ["နှုတ်ခမ်းနီ", "lipstick"], ["ရေမွှေး", "perfume"],
  ["ကလေးအဝတ်", "kidswear"], ["Power", "powerbank"], ["မျက်မှန်", "glasses"], ["ခါးပတ်", "belt"], ["Hair wax", "hairwax"],
  ["Shampoo", "shampoo"], ["Conditioner", "conditioner"], ["မျက်နှာ", "facecream"], ["လက်သည်း", "nailpolish"],
];

/** Name fragment → picture. First match wins, so specific fragments come first. */
const IMAGES: [string, string][] = [
  ["Coca", "cup_with_straw"], ["ရေသန့်", "droplet"], ["ကော်ဖီ", "hot_beverage"], ["ခေါက်ဆွဲ", "steaming_bowl"],
  ["ဆပ်ပြာ", "soap"], ["သွားတိုက်ဆေး", "toothbrush"], ["ဆန်", "cooked_rice"], ["ဆီ", "olive"], ["ဆား", "salt"],
  ["သကြား", "candy"], ["နို့", "glass_of_milk"], ["ပေါင်မုန့်", "bread"], ["ဘီစကွတ်", "cookie"], ["ကြက်ဥ", "egg"],
  ["အာလူး", "french_fries"], ["Energy", "beverage_box"], ["ဆံပင်ဆေးရည်", "lotion_bottle"], ["တစ်ရှူး", "roll_of_paper"],
  ["အားသွင်း", "electric_plug"], ["ဓာတ်ခဲ", "battery"], ["အင်္ကျီချုပ်", "sewing_needle"], ["အင်္ကျီ", "t-shirt"],
  ["ဘောင်းဘီ", "jeans"], ["မိတ်ကပ်", "mirror"], ["နားကြပ်", "headphone"], ["ဖုန်းကာဗာ", "mobile_phone"],
  ["ဖိနပ်", "running_shoe"], ["လက်ကိုင်အိတ်", "handbag"], ["နာရီ", "watch"], ["ဦးထုပ်", "billed_cap"],
  ["နှုတ်ခမ်းနီ", "lipstick"], ["ရေမွှေး", "rose"], ["ကလေးအဝတ်", "dress"], ["Power", "high_voltage"],
  ["မျက်မှန်", "glasses"], ["ခါးပတ်", "necktie"], ["Hair wax", "lotion_bottle"], ["Shampoo", "bubbles"],
  ["Conditioner", "sponge"], ["မျက်နှာ", "lotion_bottle"], ["လက်သည်း", "nail_polish"], ["ဆံပင်ညှပ်", "scissors"],
  ["မုတ်ဆိတ်", "barber_pole"], ["ခေါင်းလျှော်", "shower"], ["ဆံပင်ဆေးဆိုး", "artist_palette"], ["ခေါင်းနှိပ်", "lotus"],
  ["Facial", "sparkles"], ["Spa", "bathtub"], ["screen", "mobile_phone"], ["software", "gear"], ["သွားစစ်", "tooth"],
  ["သွားသန့်", "toothbrush"], ["ပြုပြင်", "hammer_and_wrench"],
];

async function seedImages() {
  const all = await seedShops();
  if (!all.length) return;
  const items = await db
    .select({ id: catalogItem.id, name: catalogItem.name, kind: catalogItem.kind })
    .from(catalogItem)
    // Only pictures this script set (or none), never one a person chose.
    .where(sql`(${catalogItem.imageUrl} is null or ${catalogItem.imageUrl} like '/products/demo/%') and ${inArray(catalogItem.shopId, all.map((s) => s.id))}`);
  let n = 0;
  for (const it of items) {
    const photo = it.kind === "product" ? PHOTOS.find(([frag]) => it.name.includes(frag)) : undefined;
    const hit = IMAGES.find(([frag]) => it.name.includes(frag));
    const url = photo ? `/products/photos/${photo[1]}.jpg` : `/products/demo/${hit ? hit[1] : "package"}.png`;
    await db.update(catalogItem).set({ imageUrl: url }).where(eq(catalogItem.id, it.id));
    n++;
  }
  console.log(`Gave ${n} demo items a picture.`);
}

async function main() {
  if (process.argv.includes("--clear")) {
    const r = await clear();
    console.log(`Removed ${r.shops} demo shops and ${r.users} demo owners.`);
  } else if (process.argv.includes("--images")) {
    await seedImages();
  } else {
    await seed();
    await seedActivity();
    await seedPeople();
    await seedCommerce();
    await seedCatalogDetails();
    await seedUnits();
    await seedImages();
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
