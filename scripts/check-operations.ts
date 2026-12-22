// Run only against an isolated, migrated local PostgreSQL database.
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { db } from "../lib/db";
import { user, shop, sale, saleItem, shift, catalogItem, itemVariant, payment, entry } from "../lib/db/schema";
import { postOperation, cashTotals, outstanding, adjustments } from "../lib/operations-store";
import { expected, refundable, type Operation } from "../lib/operations";
import { todayYmd } from "../lib/date-range";
const uuid = () => crypto.randomUUID();
async function main() {
  const url = new URL(process.env.DATABASE_URL!);
  assert.equal(url.username, "poscheck");
  assert.equal(url.hostname, "localhost");
  assert.match(url.searchParams.get("host") ?? "", /^\/private\/tmp\/pos-check\.[\w]+$/);
  const shopId = uuid(),
    other = uuid(),
    id = uuid(),
    vendor = uuid(),
    invoice = uuid(),
    itemId = uuid(),
    variantId = uuid(),
    exchange = uuid(),
    saleId = uuid(),
    lineId = uuid(),
    shiftId = uuid();
  const actor = { id, name: "test", owner: true };
  const run = (op: Operation, key: string = uuid(), method = "cash") =>
    postOperation(shopId, actor, { shopId, id: key, method, note: "test", op });
  await db.insert(user).values({ id, email: id + "@example.invalid", name: "test" });
  try {
    await db
      .insert(shop)
      .values([shopId, other].map((id) => ({ id, name: "test", ownerId: actor.id, businessType: "retail" as const })));
    await db.insert(catalogItem).values([
      { id: itemId, name: "tea", kind: "product", shopId, stock: 4, price: 100 },
      { id: exchange, name: "juice", kind: "product", shopId, stock: 1, cost: 40, price: 120 },
    ]);
    await db.insert(itemVariant).values({ id: variantId, itemId, shopId, values: ["Red"], stock: 4 });
    const stock = async () => (await db.select().from(catalogItem).where(eq(catalogItem.id, itemId)))[0].stock;
    await run({ kind: "open", opening: 1000 }, shiftId);
    await assert.rejects(run({ kind: "open", opening: 2000 }));
    await run({ kind: "supplier", name: "A", address: "", phone: "" }, vendor);
    const purchase: Operation = {
      kind: "purchase",
      supplierId: vendor,
      reference: "P-1",
      dueOn: todayYmd(),
      paid: 100,
      lines: [
        { itemId, variantId, qty: 10, cost: 50 },
        { itemId: exchange, variantId: null, qty: 2, cost: 40 },
      ],
    };
    await assert.rejects(postOperation(other, actor, { shopId: other, id: uuid(), op: purchase, note: "", method: "cash" }));
    await assert.rejects(run({ ...purchase, paid: 999 }));
    assert.equal(await stock(), 4);
    await run(purchase, invoice);
    await assert.rejects(run(purchase));
    assert.equal(await stock(), 14);
    assert.equal((await outstanding(db, shopId, invoice)).left, 480);
    const results = await Promise.allSettled([1, 2].map(() => run({ kind: "settlement", invoiceId: invoice, amount: 300 })));
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal((await outstanding(db, shopId, invoice)).left, 180);
    await run({ kind: "settlement", invoiceId: invoice, amount: 180 }, uuid(), "bank");
    const expense: Operation = { kind: "expense", amount: 30, category: "လစာ" };
    const eid = uuid();
    await run(expense, eid);
    await assert.rejects(run(expense, eid));
    await db.insert(sale).values({ id: saleId, shopId, total: 199, cost: 100, discount: 1, receiptNo: 1 });
    await db
      .insert(saleItem)
      .values({ id: lineId, shopId, saleId, itemId, variantId, qty: 2, unitFactor: 2, name: "tea", price: 100, cost: 50 });
    await db.insert(payment).values([
      { shopId, saleId, amount: 199, method: "cash" },
      { shopId, saleId, amount: 60, method: "cash", kind: "repay" },
    ]);
    const lines = [{ id: lineId, price: 100, qty: 2 }];
    const first = refundable(lines, 1, lineId, 0, 1),
      second = refundable(lines, 1, lineId, 1, 1);
    assert.equal(first + second, 199);
    const refund: Operation = { kind: "refund", saleId, lineId, previous: 0, qty: 1, exchange: null, difference: first };
    await run(refund);
    await assert.rejects(run(refund));
    await assert.rejects(run({ ...refund, previous: 1, difference: 999 }));
    assert.equal(await stock(), 16);
    await run({
      ...refund,
      previous: 1,
      exchange: { itemId: exchange, variantId: null, name: "juice", barcode: null, price: 0, unit: "" },
      difference: second - 120,
    });
    assert.equal(await stock(), 18);
    assert.equal((await db.select().from(itemVariant).where(eq(itemVariant.id, variantId)))[0].stock, 18);
    const [current] = await db.select().from(shift).where(eq(shift.id, shiftId));
    const target = expected(1000, await cashTotals(db, shopId, current.createdAt));
    assert.equal(target, 1000 + 199 + 60 - 100 - 300 - 30 - 199 + 120);
    await assert.rejects(run({ kind: "close", shiftId, counted: 700, expected: 0 }));
    await run({ kind: "close", shiftId, counted: 700, expected: target });
    const report = await adjustments(shopId, { preset: "today", from: todayYmd(), to: todayYmd() });
    assert.deepEqual(report, { expenses: 30, refunds: 79, profit: -49 });
    assert.equal((await db.select().from(entry).where(eq(entry.shopId, shopId))).length, 6);
    console.log(
      "PASS purchases, supplier debts, concurrency, shop isolation, rollback, duplicate protection, stock, refund, exchange, shifts, profit"
    );
  } finally {
    for (const sid of [shopId, other]) await db.delete(shop).where(eq(shop.id, sid));
    await db.delete(user).where(eq(user.id, id));
  }
}
main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$client.end());
