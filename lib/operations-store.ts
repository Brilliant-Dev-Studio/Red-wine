import { createHash } from "node:crypto";
import { and, eq, asc, isNull, sql, gte, lt } from "drizzle-orm";
import { db } from "./db";
import {
  shop,
  sale,
  saleItem,
  stockMove,
  itemVariant,
  catalogItem,
  priceChange,
  entry,
  supplier,
  shift,
  payment,
  PAYMENT_METHODS,
  type InvoiceLine,
  type DrawerTotals,
} from "./db/schema";
import { categories, expected, refundable, type RequestData } from "./operations";
import { startOf, addDays, type DateRange } from "./date-range";
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Reader = Tx | typeof db;
export class OperationError extends Error {}
function check(ok: unknown, message = "အချက်အလက် ပြန်စစ်ပါ။"): asserts ok {
  if (!ok) throw new OperationError(message);
}
function number(n: number, min = 0, max = 2_000_000_000) {
  check(Number.isSafeInteger(n) && n >= min && n <= max, "ပမာဏ ပြန်စစ်ပါ။");
  return n;
}
function clean(s: string, max = 200) {
  check(typeof s === "string" && s.trim().length <= max);
  return s.trim();
}
export async function cashTotals(tx: Reader, shopId: string, since: Date): Promise<DrawerTotals> {
  const pays = await tx
    .select({ kind: payment.kind, total: sql<number>`sum(${payment.amount})`.mapWith(Number) })
    .from(payment)
    .where(and(eq(payment.shopId, shopId), gte(payment.createdAt, since), eq(payment.method, "cash")))
    .groupBy(payment.kind);
  const changes = await tx
    .select({ kind: entry.kind, total: sql<number>`sum(${entry.cash})`.mapWith(Number) })
    .from(entry)
    .where(and(eq(entry.shopId, shopId), gte(entry.createdAt, since)))
    .groupBy(entry.kind);
  const amount = (kind: string) => [...pays, ...changes].find((r) => r.kind === kind)?.total ?? 0;
  return {
    sales: amount("sale"),
    repay: amount("repay"),
    refunds: amount("refund"),
    expenses: amount("expense"),
    purchases: amount("purchase") + amount("settlement"),
  };
}
export async function adjustments(shopId: string, range: DateRange) {
  const [r] = await db
    .select({
      expenses: sql<number>`coalesce(sum(${entry.amount}) filter(where ${entry.kind}='expense'),0)`.mapWith(Number),
      refunds: sql<number>`coalesce(sum(${entry.amount}) filter(where ${entry.kind}='refund'),0)`.mapWith(Number),
      profit: sql<number>`coalesce(sum(${entry.profitDelta}),0)`.mapWith(Number),
    })
    .from(entry)
    .where(
      and(eq(entry.shopId, shopId), gte(entry.createdAt, startOf(range.from)), lt(entry.createdAt, startOf(addDays(range.to, 1))))
    );
  return r;
}
export function returnVersion(lines: Awaited<ReturnType<typeof billLines>>, discount: number) {
  return createHash("sha256")
    .update(JSON.stringify([lines, discount]))
    .digest("hex");
}
export async function billLines(tx: Reader, shopId: string, saleId: string) {
  const lines = await tx
    .select()
    .from(saleItem)
    .where(and(eq(saleItem.shopId, shopId), eq(saleItem.saleId, saleId)))
    .orderBy(asc(saleItem.id));
  const history = await tx
    .select({ lineId: entry.lineId, qty: entry.qty, lines: entry.lines })
    .from(entry)
    .where(and(eq(entry.shopId, shopId), eq(entry.saleId, saleId)));
  const counts = new Map<string, number>();
  for (const h of history) {
    if (h.lineId) counts.set(h.lineId, (counts.get(h.lineId) ?? 0) + (h.qty ?? 0));
    else for (const l of h.lines) if (l.sourceLineId) counts.set(l.sourceLineId, (counts.get(l.sourceLineId) ?? 0) + l.qty);
  }
  return lines.map((l) => ({ ...l, previous: counts.get(l.id) ?? 0 }));
}
export async function outstanding(tx: Reader, shopId: string, invoiceId: string) {
  const [invoice] = await tx
    .select()
    .from(entry)
    .where(and(eq(entry.shopId, shopId), eq(entry.id, invoiceId), eq(entry.kind, "purchase")));
  check(invoice, "အဝယ်ဘောင်ချာ မတွေ့ပါ။");
  const paid = await tx
    .select({ paid: entry.paid })
    .from(entry)
    .where(and(eq(entry.shopId, shopId), eq(entry.invoiceId, invoiceId)));
  return { invoice, left: invoice.amount - invoice.paid - paid.reduce((sum, p) => sum + p.paid, 0) };
}
export async function move(
  tx: Tx,
  shopId: string,
  itemId: string,
  variantId: string | null,
  delta: number,
  reason: "sale" | "purchase" | "return",
  note: string,
  by: string,
  cost?: number,
  saleId?: string
): Promise<InvoiceLine> {
  const [item] = await tx
    .select()
    .from(catalogItem)
    .where(and(eq(catalogItem.shopId, shopId), eq(catalogItem.id, itemId), eq(catalogItem.kind, "product")))
    .for("update");
  check(item && item.stock !== null, "ကုန်ပစ္စည်း မတွေ့ပါ။");
  const variants = await tx
    .select()
    .from(itemVariant)
    .where(and(eq(itemVariant.shopId, shopId), eq(itemVariant.itemId, itemId)))
    .for("update");
  const variant = variants.find((v) => v.id === variantId);
  check(variant || (!variants.length && variantId === null), "ပစ္စည်း အမျိုးအစား ပြန်စစ်ပါ။");
  const after = (variant?.stock ?? item.stock) + delta;
  check(after >= 0 && item.stock + delta >= 0, "ကုန်လက်ကျန် မလောက်ပါ။");
  if (variant) await tx.update(itemVariant).set({ stock: after }).where(eq(itemVariant.id, variant.id));
  await tx
    .update(catalogItem)
    .set({ stock: item.stock + delta, cost })
    .where(eq(catalogItem.id, itemId));
  if (cost !== undefined && cost !== item.cost)
    await tx.insert(priceChange).values({ shopId, itemId, label: item.name, field: "cost", before: item.cost, after: cost, by });
  await tx.insert(stockMove).values({ shopId, itemId, variantId, change: delta, after, reason, note, unitCost: cost, saleId });
  return {
    itemId,
    variantId,
    qty: Math.abs(delta),
    unit: item.unit,
    name: variant ? item.name + " · " + variant.values.join(" / ") : item.name,
    cost: cost ?? item.cost,
    price: variant?.price ?? item.price,
  };
}
export async function postOperation(shopId: string, actor: { id: string; name: string; owner: boolean }, request: RequestData) {
  const { op, id, method } = request;
  check(request.shopId === shopId && typeof id === "string" && /^[a-f0-9-]{36}$/i.test(id));
  check(PAYMENT_METHODS.some((m) => m === method));
  const note = clean(request.note, 300),
    by = actor.name;
  return db.transaction(async (tx) => {
    const [locked] = await tx.select({ id: shop.id }).from(shop).where(eq(shop.id, shopId)).for("update");
    check(locked);
    const createdAt = new Date();
    const base = { id, shopId, actorId: actor.id, by, createdAt };
    const data = { ...base, method, note };
    const cash = (n: number) => (method === "cash" ? n : 0);
    const [prior] = await tx
      .select({ id: entry.id })
      .from(entry)
      .where(and(eq(entry.shopId, shopId), eq(entry.id, id)));
    check(!prior, "မှတ်တမ်းတင်ပြီးပါပြီ။ စာရင်း ပြန်စစ်ပါ။");
    switch (op.kind) {
      case "supplier": {
        const values = { name: clean(op.name, 100), phone: clean(op.phone, 40), address: clean(op.address) };
        check(values.name);
        if (op.supplierId) {
          const changed = await tx
            .update(supplier)
            .set(values)
            .where(and(eq(supplier.shopId, shopId), eq(supplier.id, op.supplierId)))
            .returning({ id: supplier.id });
          check(changed.length);
        } else await tx.insert(supplier).values({ ...base, ...values });
        break;
      }
      case "purchase": {
        const [vendor] = await tx
          .select()
          .from(supplier)
          .where(and(eq(supplier.shopId, shopId), eq(supplier.id, op.supplierId)));
        check(vendor, "ကုန်ပေးသွင်းသူ ရွေးပါ။");
        check(Array.isArray(op.lines) && op.lines.length && op.lines.length <= 100);
        const lines: InvoiceLine[] = [];
        const reference = clean(op.reference, 80);
        let amount = 0;
        for (const l of op.lines) {
          const qty = number(l.qty, 1, 10000000),
            cost = number(l.cost, 0, 100000000);
          amount = number(amount + qty * cost);
          check(
            !lines.some((p) => p.itemId === l.itemId && (p.variantId === l.variantId || p.cost !== cost)),
            "ပစ္စည်းထပ်နေသည် သို့မဟုတ် အမျိုးကွဲများ၏ ဝယ်ဈေးမတူပါ။"
          );
          lines.push(await move(tx, shopId, l.itemId, l.variantId, qty, "purchase", vendor.name + " " + reference, by, cost));
        }
        const paid = number(op.paid, 0, amount);
        const dueOn = op.dueOn || null;
        check(
          !dueOn ||
            (/^\d{4}-\d{2}-\d{2}$/.test(dueOn) &&
              Number.isFinite(Date.parse(dueOn)) &&
              new Date(dueOn).toISOString().slice(0, 10) === dueOn)
        );
        await tx
          .insert(entry)
          .values({
            ...data,
            kind: "purchase",
            supplierId: vendor.id,
            amount,
            paid,
            cash: cash(-paid),
            reference,
            lines,
            dueOn: paid < amount ? dueOn : null,
          });
        break;
      }
      case "settlement": {
        const { invoice, left } = await outstanding(tx, shopId, op.invoiceId);
        const paid = number(op.amount, 1, left);
        await tx
          .insert(entry)
          .values({
            ...data,
            kind: op.kind,
            supplierId: invoice.supplierId,
            invoiceId: invoice.id,
            reference: invoice.reference,
            amount: paid,
            paid,
            cash: cash(-paid),
          });
        break;
      }
      case "expense": {
        check(categories.includes(op.category));
        const amount = number(op.amount, 1);
        await tx
          .insert(entry)
          .values({
            ...data,
            kind: op.kind,
            category: op.category,
            amount,
            paid: amount,
            cash: cash(-amount),
            profitDelta: -amount,
          });
        break;
      }
      case "refund": {
        const [bill] = await tx
          .select()
          .from(sale)
          .where(and(eq(sale.shopId, shopId), eq(sale.id, op.saleId)))
          .for("update");
        check(bill && !bill.due, "အကြွေးကျန်သော ဘောင်ချာကို အရင်ရှင်းပါ။");
        const rows = await billLines(tx, shopId, bill.id);
        const reference = String(bill.receiptNo ?? bill.id);
        check(note, "ပြန်အပ်ရတဲ့ အကြောင်းရင်း ထည့်ပါ။");
        const batch = "returns" in op;
        if (batch) check(op.version === returnVersion(rows, bill.discount), "ဘေလ်ပြောင်းထားပါတယ်။ ပြန်ဖွင့်ပြီး စစ်ပါ။");
        const incoming = batch ? op.returns : [{ lineId: op.lineId, qty: op.qty, previous: op.previous, restock: true }];
        const outgoing = batch ? op.replacements : op.exchange ? [{ ...op.exchange, qty: op.qty }] : [];
        check(Array.isArray(incoming) && incoming.length && incoming.length <= rows.length);
        check(Array.isArray(outgoing) && outgoing.length <= 300);
        const used = new Set<string>();
        const lines: InvoiceLine[] = [];
        let difference = 0,
          profitDelta = 0,
          count = 0;
        for (const selected of incoming) {
          const row = rows.find((r) => r.id === selected?.lineId);
          check(row?.itemId && row.previous === selected.previous && !used.has(row.id), "ဘောင်ချာ ပြန်စစ်ပါ။");
          used.add(row.id);
          const qty = number(selected.qty, 1, row.qty - row.previous);
          check(typeof selected.restock === "boolean");
          const refund = refundable(rows, bill.discount, row.id, row.previous, qty);
          if (selected.restock) {
            await move(
              tx,
              shopId,
              row.itemId,
              row.variantId,
              qty * row.unitFactor,
              "return",
              "#" + reference,
              by,
              undefined,
              bill.id,
            );
          } else {
            const [item] = await tx
              .select({ kind: catalogItem.kind })
              .from(catalogItem)
              .where(and(eq(catalogItem.shopId, shopId), eq(catalogItem.id, row.itemId)));
            check(item?.kind === "product");
          }
          lines.push({
            sourceLineId: row.id,
            restock: selected.restock,
            itemId: row.itemId,
            variantId: row.variantId,
            name: row.name,
            qty,
            cost: row.cost,
            price: row.price,
            unit: row.unitName ?? "",
          });
          count += qty;
          difference += refund;
          profitDelta += (selected.restock ? row.cost * qty : 0) - refund;
        }
        for (const swap of outgoing) {
          const qty = number(swap?.qty, 1, 100000);
          check(typeof swap.itemId === "string" && (swap.variantId === null || typeof swap.variantId === "string"));
          const out = await move(
            tx,
            shopId,
            swap.itemId,
            swap.variantId,
            -qty,
            "sale",
            "#" + reference + " လဲလှယ်",
            by,
            undefined,
            bill.id,
          );
          check(!batch || out.price === swap.price, "လဲယူမယ့်ပစ္စည်း ဈေးပြောင်းထားပါတယ်။");
          lines.push(out);
          difference -= out.price * qty;
          profitDelta += (out.price - out.cost) * qty;
        }
        check(op.difference === difference, "ဈေးနှုန်း ပြောင်းထားပါတယ်။ ပြန်စစ်ပါ။");
        await tx.insert(entry).values({
          ...data,
          kind: "refund",
          amount: number(difference, -2000000000),
          paid: difference,
          cash: cash(-difference),
          profitDelta: number(profitDelta, -2147483648, 2147483647),
          lines,
          saleId: bill.id,
          lineId: incoming.length === 1 ? incoming[0].lineId : null,
          reference,
          qty: number(count, 1),
        });
        break;
      }
      case "open":
      case "close": {
        const [current] = await tx
          .select()
          .from(shift)
          .where(and(eq(shift.shopId, shopId), isNull(shift.closedAt)))
          .for("update");
        if (op.kind === "open") {
          check(!current, "ငွေစာရင်း ဖွင့်ထားပြီးပါပြီ။");
          await tx.insert(shift).values({ ...base, opening: number(op.opening) });
        } else {
          check(
            current && current.id === op.shiftId && (actor.owner || actor.id === current.actorId),
            "ဖွင့်ထားသူ သို့မဟုတ် ဆိုင်ရှင်သာ ပိတ်နိုင်သည်။"
          );
          const totals = await cashTotals(tx, shopId, current.createdAt);
          check(op.expected === expected(current.opening, totals), "ငွေစာရင်း ပြောင်းထားသည်။ ပြန်စစ်ပါ။");
          await tx
            .update(shift)
            .set({ counted: number(op.counted), closedBy: by, closedAt: createdAt, closeId: id, totals, note })
            .where(eq(shift.id, current.id));
        }
        break;
      }
      default:
        throw new OperationError("မှားနေပါတယ်။");
    }
  });
}
