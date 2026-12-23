import { and, asc, desc, eq, gte, lt, isNull, isNotNull, inArray } from "drizzle-orm";
import { body, mobileShop, json } from "@/lib/mobile";
import { db } from "@/lib/db";
import { entry, supplier, shift, customer } from "@/lib/db/schema";
import { addDays, parseRange, startOf } from "@/lib/date-range";
import { categories, expected } from "@/lib/operations";
import { billLines, cashTotals, postOperation, returnVersion, OperationError } from "@/lib/operations-store";
import { supplierInvoices } from "@/lib/operations-report";
import { shopSettings } from "@/lib/shop-settings";
import { canEditOrder } from "@/lib/permissions";
import { readOrder, updateOrder } from "@/lib/order-edit";
import { findInvoices } from "@/app/app/(shop)/_operations/invoices";
import { products } from "@/app/app/(shop)/_operations/products";

const denied = () => json({ error: "အသုံးပြုခွင့် မရှိပါ။" }, 403);
const missing = () => json({ error: "မတွေ့ပါ။" }, 404);
export async function GET(request: Request) {
  const ctx = await mobileShop(request);
  if (ctx instanceof Response) return ctx;
  const { actor, shop } = ctx,
    id = shop.id,
    owner = actor.kind === "owner";
  const sp = Object.fromEntries(new URL(request.url).searchParams);
  const range = parseRange(sp.from || sp.range ? sp : { range: "month" });
  const start = startOf(range.from),
    end = startOf(addDays(range.to, 1));
  const page = Math.max(1, Math.min(10000, Number.parseInt(sp.page) || 1));
  const base = { methods: shopSettings(shop.settings).methods, range };
  const period = and(eq(entry.shopId, id), gte(entry.createdAt, start), lt(entry.createdAt, end));
  if (sp.section === "edit") {
    if (!canEditOrder(actor.perms)) return denied();
    const order = await readOrder(db, id, sp.id);
    if (!order) return missing();
    const { bill, lines, pay, version, reason, extras } = order;
    const people = actor.perms.editCustomer
      ? await db
          .select({ id: customer.id, name: customer.name, phone: customer.phone })
          .from(customer)
          .where(eq(customer.shopId, id))
          .orderBy(asc(customer.name))
      : [];
    return json({
      ...base,
      people,
      version,
      reason,
      extras,
      note: bill.note ?? "",
      method: pay?.method,
      discount: bill.discount,
      customerId: bill.customerId,
      choices: actor.perms.editItems ? await products(id) : [],
      lines: lines.map(({ id, itemId, variantId, price, qty, name }) => ({
        id,
        itemId,
        variantId,
        price,
        qty,
        name,
      })),
    });
  }
  if (sp.section === "shifts") {
    const [active] = await db
      .select()
      .from(shift)
      .where(and(eq(shift.shopId, id), isNull(shift.closedAt)));
    const records = await db
      .select()
      .from(shift)
      .where(
        and(
          eq(shift.shopId, id),
          isNotNull(shift.closedAt),
          gte(shift.closedAt, start),
          lt(shift.closedAt, end),
          owner ? undefined : eq(shift.actorId, actor.id)
        )
      )
      .orderBy(desc(shift.closedAt));
    if (active && !owner && active.actorId !== actor.id) return json({ ...base, records, blocked: active.by });
    const totals = active ? await cashTotals(db, id, active.createdAt) : null;
    return json({ ...base, records, active, totals, expected: totals ? expected(active.opening, totals) : 0 });
  }
  if (sp.section === "returns") {
    if (!actor.perms.refund) return denied();
    const matches = await findInvoices(id, (sp.q ?? "").trim().slice(0, 100).replace(/^#/, ""), sp.id, page);
    if (sp.id) {
      const bill = matches[0];
      if (!bill) return missing();
      const lines = await billLines(db, id, bill.id);
      return json({
        ...base,
        bill,
        version: returnVersion(lines, bill.discount),
        choices: await products(id),
        lines: lines.map(({ id, itemId, qty, price, name, previous, unitName }) => ({
          id,
          itemId,
          qty,
          price,
          name,
          previous,
          unitName,
        })),
      });
    }
    if (sp.q !== undefined) return json({ matches: matches.slice(0, 8), more: matches.length > 8 });
    const records = await db
      .select({
        id: entry.id,
        reference: entry.reference,
        amount: entry.amount,
        note: entry.note,
        by: entry.by,
        method: entry.method,
        createdAt: entry.createdAt,
        qty: entry.qty,
        lines: entry.lines,
      })
      .from(entry)
      .where(and(period, eq(entry.kind, "refund")))
      .orderBy(desc(entry.createdAt));
    return json({
      ...base,
      matches: matches.slice(0, 8),
      more: matches.length > 8,
      records: records.map((r) => ({
        ...r,
        lines: r.lines.map(({ name, qty, restock }) => ({ name, qty, restock })),
      })),
    });
  }
  if (!owner) return denied();
  if (sp.section === "expenses")
    return json({
      ...base,
      categories,
      records: await db
        .select()
        .from(entry)
        .where(and(period, eq(entry.kind, "expense")))
        .orderBy(desc(entry.createdAt)),
    });
  if (sp.section !== "suppliers" && sp.section !== "purchases") return missing();
  const [vendors, balances, records] = await Promise.all([
    db.select().from(supplier).where(eq(supplier.shopId, id)).orderBy(asc(supplier.name)),
    supplierInvoices(id, new Date(Date.now() + 1000)),
    db
      .select()
      .from(entry)
      .where(and(eq(entry.shopId, id), inArray(entry.kind, ["purchase", "settlement"])))
      .orderBy(desc(entry.createdAt)),
  ]);
  const due = new Map(balances.map((b) => [b.invoice, b.balance]));
  const amounts = new Map<string, number>();
  for (const b of balances) if (b.id) amounts.set(b.id, (amounts.get(b.id) ?? 0) + b.balance);
  return json({
    ...base,
    vendors: vendors.map((v) => ({ ...v, balance: amounts.get(v.id) ?? 0 })),
    choices: sp.section === "purchases" ? await products(id) : [],
    records: records
      .filter((r) => (r.createdAt >= start && r.createdAt < end) || !!due.get(r.id))
      .map((r) => ({ ...r, balance: due.get(r.id) ?? 0, inPeriod: r.createdAt >= start && r.createdAt < end })),
  });
}

export async function POST(request: Request) {
  const ctx = await mobileShop(request);
  if (ctx instanceof Response) return ctx;
  const { shop, actor } = ctx,
    data = await body(request);
  if (data?.shopId !== shop.id) return denied();
  const kind = data.op?.kind;
  try {
    if (kind === "edit") {
      if (!canEditOrder(actor.perms)) return denied();
      await updateOrder(shop.id, actor, data.op.saleId, data.op.edit);
    } else {
      if (kind === "refund") {
        if (!actor.perms.refund || !Array.isArray(data.op.returns)) return denied();
      } else if (
        kind !== "open" &&
        kind !== "close" &&
        (actor.kind !== "owner" || !["purchase", "settlement", "expense", "supplier"].includes(kind))
      )
        return denied();
      if (!shopSettings(shop.settings).methods.includes(data.method)) return denied();
      await postOperation(shop.id, { ...actor, owner: actor.kind === "owner" }, data);
    }
    return json({ ok: true });
  } catch (e) {
    if (e instanceof OperationError) return json({ error: e.message }, 400);
    if ((e as { cause?: { code?: string } })?.cause?.code === "23505")
      return json({ error: "မှတ်တမ်းထပ်နေပါတယ်။ ပြန်စစ်ပါ။" }, 409);
    throw e;
  }
}
