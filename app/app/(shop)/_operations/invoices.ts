import "server-only";
import { and, desc, eq, exists, ilike, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { customer, sale, saleItem } from "@/lib/db/schema";

export async function findInvoices(shopId: string, q: string, selected = "", page = 1) {
  const pattern = "%" + q.replace(/[\\%_]/g, "\\$&") + "%";
  const matchNumber = (v: string) => (/^\d{1,9}$/.test(v) ? eq(sale.receiptNo, Number(v)) : undefined);
  const search = q
    ? or(
        eq(sale.id, q),
        /^\d{1,9}$/.test(q)
          ? or(
              matchNumber(q),
              sql`cast(${sale.receiptNo} as text) like ${q.replace(/^0+(?=\d)/, "") + "%"}`,
              sql`lpad(cast(${sale.receiptNo} as text),5,'0') like ${q + "%"}`,
            )
          : undefined,
        ilike(customer.name, pattern),
        ilike(customer.phone, pattern),
        exists(
          db
            .select({ id: saleItem.id })
            .from(saleItem)
            .where(and(eq(saleItem.shopId, shopId), eq(saleItem.saleId, sale.id), ilike(saleItem.name, pattern))),
        ),
      )
    : undefined;
  const orders = await db
    .select({
      id: sale.id,
      no: sale.receiptNo,
      total: sale.total,
      due: sale.due,
      discount: sale.discount,
      at: sale.createdAt,
      name: customer.name,
      count: sale.itemCount,
    })
    .from(sale)
    .leftJoin(customer, and(eq(customer.shopId, shopId), eq(customer.id, sale.customerId)))
    .where(and(eq(sale.shopId, shopId), selected ? or(eq(sale.id, selected), matchNumber(selected)) : search))
    .orderBy(
      ...(!selected && matchNumber(q) ? [sql`case when ${matchNumber(q)} then 0 else 1 end`] : []),
      desc(sale.createdAt),
      desc(sale.id),
    )
    .limit(selected ? 1 : 9)
    .offset(selected ? 0 : (page - 1) * 8);
  return orders;
}
