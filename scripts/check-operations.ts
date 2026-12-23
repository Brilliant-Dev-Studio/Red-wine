// Run only against an isolated, migrated local PostgreSQL database.
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { db } from "../lib/db";
import { user, shop, sale, saleItem, shift, catalogItem, itemVariant, payment, entry } from "../lib/db/schema";
import { billLines, returnVersion, postOperation, cashTotals, outstanding, adjustments } from "../lib/operations-store";
import { expected, refundable, type Operation } from "../lib/operations";
import { operationReport, periodTotals, afterReturns, netFlow, netSales, paymentFlow } from "../lib/operations-report";
import { todayYmd, startOf, addDays } from "../lib/date-range";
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
    const day = todayYmd();
    const access = { owner: true, actorId: id, refund: true };
    const range = { from: day, to: day };
    const ops = await operationReport(shopId, range, access);
    assert.equal(ops.suppliers[0].balance, 0);
    assert.equal(ops.total.purchases, 580);
    assert.equal(ops.total.settlements, 480);
    assert.equal(ops.total.paid, 100);
    assert.equal(afterReturns(199, ops.total), 120);
    assert.equal(netFlow(259, ops.total), -430);
    assert.deepEqual(netSales({ revenue: 199, profit: 79, orders: 1 }, ops.total),
      { revenue: 120, profit: 30, gross: 60, margin: 25, orders: 1 });
    const loss = netSales({ revenue: 0, profit: 0, orders: 0 }, ops.total);
    assert.equal(loss.margin, null);
    assert.equal(loss.profit, -49);
    const flow = paymentFlow(259, ops.total);
    assert.equal(flow.incoming - flow.outgoing, -430);
    assert.equal(flow.net, -430);
    assert.equal(ops.methods.get("bank")?.settlements, 180);
    assert.equal(ops.total.cash + 259 + 1000, target);
    assert.equal(ops.shifts[0].difference, 700 - target);
    assert.deepEqual(ops.days.get(day), ops.total);
    const totals = await periodTotals([shopId, other], range);
    assert.equal(totals.has(other), false);
    assert.deepEqual(totals.get(shopId), {shopId, ...ops.total});
    const limited = await operationReport(shopId, range, {owner:false, actorId:other, refund:false});
    assert.deepEqual([limited.suppliers,limited.expenses,limited.shifts,limited.returns,limited.purchases],[[],[],[],[],[]]);
    // Later repayments and shift closes must not leak into the earlier day's figures.
    const tomorrow = addDays(day,1);
    const midnight = startOf(tomorrow);
    await db.update(entry).set({createdAt:midnight}).where(eq(entry.invoiceId,invoice));
    await db.update(shift).set({closedAt:midnight}).where(eq(shift.id,shiftId));
    const historical = await operationReport(shopId, range, access);
    assert.equal(historical.suppliers[0].balance,480);
    assert.equal(historical.purchases[0].balance,480);
    assert.equal(historical.shifts[0].counted,null);
    assert.equal(historical.shifts[0].target,null);
    const next = await operationReport(shopId,{from:tomorrow,to:tomorrow},access);
    assert.equal(next.total.purchases,0);
    assert.equal(next.total.settlements,480);
    assert.equal(next.suppliers[0].balance,0);
    assert.equal(next.shifts[0].counted,700);
    // One settlement for multiple returned items, including one damaged item.
    const mixedId = uuid(), tea = uuid(), juice = uuid(), key = uuid();
    await db.insert(sale).values({id:mixedId,shopId,total:219,cost:90,discount:1,receiptNo:2});
    await db.insert(saleItem).values([
      {id:tea,shopId,saleId:mixedId,itemId,variantId,name:"tea",qty:1,unitFactor:2,price:100,cost:50},
      {id:juice,shopId,saleId:mixedId,itemId:exchange,name:"juice",qty:1,price:120,cost:40},
    ]);
    const original = await billLines(db,shopId,mixedId);
    const batch: Operation = {
      kind:"refund",saleId:mixedId,version:returnVersion(original,1),difference:-21,
      returns:[{lineId:tea,qty:1,previous:0,restock:true},{lineId:juice,qty:1,previous:0,restock:false}],
      replacements:[{itemId:exchange,variantId:null,qty:2,price:120}],
    };
    await assert.rejects(run({...batch,returns:[batch.returns[0],batch.returns[0]]}));
    await assert.rejects(run({...batch,difference:0}));
    await assert.rejects(run({...batch,replacements:[{...batch.replacements[0],qty:3}],difference:-141}));
    assert.equal(await stock(),18);
    await run(batch,key,"kbzpay");
    await assert.rejects(run(batch));
    assert.equal(await stock(),20);
    assert.equal((await db.select().from(catalogItem).where(eq(catalogItem.id,exchange)))[0].stock,0);
    assert.deepEqual((await billLines(db,shopId,mixedId)).map(l=>l.previous),[1,1]);
    const [record]=await db.select().from(entry).where(eq(entry.id,key));
    assert.deepEqual([record.amount,record.profitDelta,record.cash,record.qty,record.lines.length],[-21,-9,0,2,3]);
    console.log("PASS multi-item returns, damaged goods, net exchange, stale receipts and rollback");
    console.log("PASS report totals, payment methods, permissions, Yangon cutoff and overnight shifts");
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
