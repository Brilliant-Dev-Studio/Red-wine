import "server-only";
import { methodLabel } from "@/app/_components/payment-method";
import { and, eq, inArray, lte, ne, sql } from "drizzle-orm";
import { db } from "./db";
import { catalogItem, customer as customerTable, itemUnit, itemVariant, pendingBill, sale } from "./db/schema";
import { getOrder } from "./orders-data";
import { money } from "./currency";
import { receiptInfo, type ReceiptInfo } from "./shop-settings";
import type { shop as shopTable } from "./db/schema";

/** Everything a printed receipt / invoice shows. Plain data, no costs. */
export type PrintDoc = {
  info: ReceiptInfo;
  /** "#00012", or null for old sales without a number. */
  no: string | null;
  at: string;
  customer: { name: string; phone: string | null; address: string | null } | null;
  /** The shop as sender on delivery labels (always its real phone/address). */
  sender: { name: string; phone: string | null; address: string | null };
  staff: string | null;
  ticketNo: number | null;
  lines: { name: string; qty: number; unit: string | null; price: number; staff: string | null }[];
  qty: number;
  subtotal: number;
  discount: number;
  extras: { label: string; amount: number }[];
  total: number;
  payments: { label: string; amount: number; repay: boolean; at: string }[];
  /** Paid at the counter (sale payments only, not later repayments). */
  paidAtSale: number;
  tip: number;
  tipStaff: string | null;
  /** Still owed now. */
  due: number;
  /** What this customer still owes on earlier bills (credit customers only). */
  prevDue: number;
  note: string | null;
  /** A bill still on hold (pending): printed as an invoice to pay, not a receipt. */
  pending?: boolean;
};

export async function getPrintDoc(shop: typeof shopTable.$inferSelect, saleId: string): Promise<PrintDoc | null> {
  const o = await getOrder(shop.id, saleId);
  if (!o) return null;
  const s = o.sale;
  const [addr] = o.customer?.id ? await db.select({ address: customerTable.address }).from(customerTable).where(eq(customerTable.id, o.customer.id)) : [];
  const [prev] = o.customer?.id
    ? await db
        .select({ due: sql<number>`coalesce(sum(${sale.due}), 0)::int` })
        .from(sale)
        .where(and(eq(sale.shopId, shop.id), eq(sale.customerId, o.customer.id), ne(sale.id, saleId), lte(sale.createdAt, o.sale.createdAt)))
    : [];
  return {
    info: receiptInfo(shop),
    no: s.receiptNo ? `#${String(s.receiptNo).padStart(5, "0")}` : null,
    at: s.createdAt.toISOString(),
    customer: o.customer?.name ? { name: o.customer.name, phone: o.customer.phone, address: addr?.address ?? null } : null,
    sender: { name: shop.name, phone: shop.phone, address: shop.address },
    staff: o.staff,
    ticketNo: o.ticketNo,
    lines: o.lines.map((l) => ({ name: l.name, qty: l.qty, unit: l.unit, price: l.price, staff: l.staff })),
    qty: o.lines.reduce((t, l) => t + l.qty, 0),
    subtotal: o.subtotal,
    discount: s.discount,
    extras: s.extras,
    total: s.total,
    payments: o.payments.map((p) => ({ label: p.fxCurrency && p.fxAmount ? `${methodLabel(p.method)} · ${money(p.fxCurrency).amt(p.fxAmount)}` : methodLabel(p.method), amount: p.amount, repay: p.kind === "repay", at: p.at.toISOString() })),
    paidAtSale: o.payments.filter((p) => p.kind !== "repay").reduce((t, p) => t + p.amount, 0),
    tip: s.tip,
    tipStaff: o.tipStaff,
    due: s.due,
    prevDue: prev?.due ?? 0,
    note: s.note,
  };
}

/** An open pending bill as an invoice (today's prices, nothing paid yet). */
export async function getPendingPrintDoc(shop: typeof shopTable.$inferSelect, id: string): Promise<PrintDoc | null> {
  const [b] = await db
    .select()
    .from(pendingBill)
    .where(and(eq(pendingBill.id, id), eq(pendingBill.shopId, shop.id), eq(pendingBill.status, "open")));
  if (!b) return null;
  const itemIds = [...new Set(b.lines.map((l) => l.itemId))];
  const [items, variants, units, [cust], [prev]] = await Promise.all([
    itemIds.length ? db.select({ id: catalogItem.id, name: catalogItem.name, price: catalogItem.price, unit: catalogItem.unit }).from(catalogItem).where(and(eq(catalogItem.shopId, shop.id), inArray(catalogItem.id, itemIds))) : [],
    itemIds.length ? db.select({ id: itemVariant.id, values: itemVariant.values, price: itemVariant.price }).from(itemVariant).where(inArray(itemVariant.itemId, itemIds)) : [],
    itemIds.length ? db.select({ id: itemUnit.id, name: itemUnit.name, price: itemUnit.price }).from(itemUnit).where(inArray(itemUnit.itemId, itemIds)) : [],
    b.customerId ? db.select({ name: customerTable.name, phone: customerTable.phone, address: customerTable.address }).from(customerTable).where(eq(customerTable.id, b.customerId)) : [],
    b.customerId
      ? db.select({ due: sql<number>`coalesce(sum(${sale.due}), 0)::int` }).from(sale).where(and(eq(sale.shopId, shop.id), eq(sale.customerId, b.customerId)))
      : [],
  ]);
  const lines = b.lines.flatMap((l) => {
    const it = items.find((i) => i.id === l.itemId);
    if (!it) return [];
    const v = variants.find((x) => x.id === l.variantId);
    const u = units.find((x) => x.id === l.unitId);
    return [{ name: v ? `${it.name} (${v.values.join(" / ")})` : it.name, qty: l.qty, unit: u?.name ?? it.unit, price: u ? u.price : (v?.price ?? it.price), staff: null }];
  });
  const subtotal = lines.reduce((t, l) => t + l.qty * l.price, 0);
  const discount = Math.min(b.discount, subtotal);
  const total = subtotal - discount + b.extras.reduce((t, x) => t + x.amount, 0);
  const name = cust?.name ?? b.name;
  return {
    info: receiptInfo(shop),
    no: `P-${b.number}`,
    at: b.updatedAt.toISOString(),
    customer: name ? { name, phone: cust?.phone ?? null, address: cust?.address ?? null } : null,
    sender: { name: shop.name, phone: shop.phone, address: shop.address },
    staff: b.createdBy,
    ticketNo: null,
    lines,
    qty: lines.reduce((t, l) => t + l.qty, 0),
    subtotal,
    discount,
    extras: b.extras.map((x) => ({ label: x.label, amount: x.amount })),
    total,
    payments: [],
    paidAtSale: 0,
    tip: 0,
    tipStaff: null,
    due: total,
    prevDue: prev?.due ?? 0,
    note: b.note,
    pending: true,
  };
}
