import "server-only";
import { and, asc, desc, eq, gt, gte, ilike, lt, or, sql, type SQL } from "drizzle-orm";
import { addDays, startOf, type DateRange } from "./date-range";
import { db } from "./db";
import { catalogItem, customer, payment, PAYMENT_METHODS, sale, saleItem, staff, ticket, type PaymentMethod } from "./db/schema";

export const PAGE_SIZE = 30;
export type OrderStatus = "all" | "paid" | "due";
export type OrderMethod = PaymentMethod | "credit" | "all";
export type OrderFilters = { q: string; status: OrderStatus; method: OrderMethod; page: number };

export function parseOrderFilters(sp: Record<string, string | string[] | undefined>): OrderFilters {
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : sp[k]) ?? "";
  const status = one("status");
  const method = one("method");
  return {
    q: one("q").trim().slice(0, 60),
    status: status === "paid" || status === "due" ? status : "all",
    method: method === "credit" || (PAYMENT_METHODS as readonly string[]).includes(method) ? (method as OrderMethod) : "all",
    page: Math.max(1, Math.min(500, Number(one("page")) || 1)),
  };
}

/** Methods paid on a sale, e.g. "cash,kbzpay" (empty when nothing was paid). */
const methodsOf = sql<string>`coalesce((select string_agg(distinct ${payment.method}, ',') from ${payment} where ${payment.saleId} = ${sale.id}), '')`;

/**
 * "ဘီစကွတ် ×2၊ ဆား" for the sale in the outer query. Written with explicit
 * aliases: in a single-table select drizzle drops the table name from columns,
 * which would point the subquery at itself.
 */
export const itemNames = sql<string>`coalesce((select string_agg(si.name || case when si.qty > 1 then ' ×' || si.qty else '' end, '၊ ' order by si.id) from sale_item si where si.sale_id = "sale"."id"), '')`;

export type OrderRow = Awaited<ReturnType<typeof getOrders>>["rows"][number];

/** One page of a shop's orders in a date range, with filters and totals. */
export async function getOrders(shopId: string, range: DateRange, f: OrderFilters) {
  const where: (SQL | undefined)[] = [eq(sale.shopId, shopId), gte(sale.createdAt, startOf(range.from)), lt(sale.createdAt, startOf(addDays(range.to, 1)))];
  if (f.status === "paid") where.push(eq(sale.due, 0));
  if (f.status === "due") where.push(gt(sale.due, 0));
  if (f.method === "credit") where.push(sql`not exists (select 1 from ${payment} where ${payment.saleId} = ${sale.id})`);
  else if (f.method !== "all") where.push(sql`exists (select 1 from ${payment} where ${payment.saleId} = ${sale.id} and ${payment.method} = ${f.method})`);
  if (f.q) {
    const num = f.q.replace(/^#/, "").replace(/[၀-၉]/g, (d) => String(d.charCodeAt(0) - 0x1040));
    const like = `%${f.q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
    where.push(
      or(
        /^\d{1,9}$/.test(num) ? eq(sale.receiptNo, Number(num)) : undefined,
        ilike(customer.name, like),
        ilike(customer.phone, like),
        ilike(sale.note, like),
        sql`exists (select 1 from sale_item si where si.sale_id = "sale"."id" and si.name ilike ${like})`,
      ),
    );
  }
  const cond = and(...where);

  const [rows, [sum]] = await Promise.all([
    db
      .select({
        id: sale.id,
        receiptNo: sale.receiptNo,
        at: sale.createdAt,
        customer: customer.name,
        phone: customer.phone,
        staff: staff.name,
        items: sale.itemCount,
        names: itemNames,
        /** Up to three product pictures, for the row's thumbnail stack. */
        imgs: sql<string[] | null>`(select (array_agg(ci.image_url order by si.id) filter (where ci.image_url is not null))[1:3] from sale_item si join catalog_item ci on ci.id = si.item_id where si.sale_id = "sale"."id")`,
        total: sale.total,
        discount: sale.discount,
        due: sale.due,
        tip: sale.tip,
        hasExtras: sql<boolean>`jsonb_array_length(${sale.extras}) > 0`,
        note: sale.note,
        methods: methodsOf,
      })
      .from(sale)
      .leftJoin(customer, eq(sale.customerId, customer.id))
      .leftJoin(staff, eq(sale.staffId, staff.id))
      .where(cond)
      .orderBy(desc(sale.createdAt))
      .limit(PAGE_SIZE)
      .offset((f.page - 1) * PAGE_SIZE),
    db
      .select({
        orders: sql<number>`count(*)::int`,
        revenue: sql<number>`coalesce(sum(${sale.total}), 0)::int`,
        profit: sql<number>`coalesce(sum(${sale.total} - ${sale.cost}), 0)::int`,
        due: sql<number>`coalesce(sum(${sale.due}), 0)::int`,
        dueCount: sql<number>`count(*) filter (where ${sale.due} > 0)::int`,
        items: sql<number>`coalesce(sum(${sale.itemCount}), 0)::int`,
      })
      .from(sale)
      .leftJoin(customer, eq(sale.customerId, customer.id))
      .where(cond),
  ]);

  return {
    rows: rows.map((r) => ({ ...r, methods: (r.methods ? r.methods.split(",") : []) as PaymentMethod[] })),
    summary: sum,
    pages: Math.max(1, Math.ceil(sum.orders / PAGE_SIZE)),
  };
}

/** Everything about one order, for its detail page and receipt. */
export async function getOrder(shopId: string, id: string) {
  const [row] = await db
    .select({ sale, customer: { id: customer.id, name: customer.name, phone: customer.phone }, staff: staff.name })
    .from(sale)
    .leftJoin(customer, eq(sale.customerId, customer.id))
    .leftJoin(staff, eq(sale.staffId, staff.id))
    .where(and(eq(sale.id, id), eq(sale.shopId, shopId)));
  if (!row) return null;
  const [lines, pays, [tk], [tipTo]] = await Promise.all([
    db
      .select({
        id: saleItem.id,
        itemId: saleItem.itemId,
        name: saleItem.name,
        qty: saleItem.qty,
        unit: saleItem.unitName,
        price: saleItem.price,
        cost: saleItem.cost,
        commission: saleItem.commission,
        staff: staff.name,
        imageUrl: catalogItem.imageUrl,
        kind: catalogItem.kind,
      })
      .from(saleItem)
      .leftJoin(staff, eq(saleItem.staffId, staff.id))
      .leftJoin(catalogItem, eq(saleItem.itemId, catalogItem.id))
      .where(eq(saleItem.saleId, id))
      .orderBy(asc(saleItem.id)),
    db.select({ method: payment.method, amount: payment.amount, at: payment.createdAt, kind: payment.kind, fxCurrency: payment.fxCurrency, fxAmount: payment.fxAmount, fxRate: payment.fxRate, fxChange: payment.fxChange }).from(payment).where(eq(payment.saleId, id)).orderBy(asc(payment.createdAt)),
    db.select({ number: ticket.number }).from(ticket).where(eq(ticket.saleId, id)),
    row.sale.tipStaffId ? db.select({ name: staff.name }).from(staff).where(eq(staff.id, row.sale.tipStaffId)) : [undefined],
  ]);
  const subtotal = lines.reduce((t, l) => t + l.price * l.qty, 0);
  return { ...row, lines, payments: pays, subtotal, ticketNo: tk?.number ?? null, tipStaff: tipTo?.name ?? null };
}
