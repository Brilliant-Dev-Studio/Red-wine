import { sql } from "drizzle-orm";
import { date, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { shop } from "./shop-schema";

const base = () => ({
  id: text("id").primaryKey(),
  shopId: text("shop_id")
    .notNull()
    .references(() => shop.id, { onDelete: "cascade" }),
  actorId: text("actor_id").notNull(),
  by: text("by").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
export const supplier = pgTable(
  "supplier",
  {
    ...base(),
    name: text("name").notNull(),
    phone: text("phone").notNull(),
    address: text("address").notNull(),
  },
  (t) => [index("supplier_shop_idx").on(t.shopId)]
);

export type InvoiceLine = {
  /** In a refund, identifies an incoming sale line. Older receipts used entry.lineId. */
  sourceLineId?: string;
  restock?: boolean;
  itemId: string;
  variantId: string | null;
  name: string;
  qty: number;
  cost: number;
  unit: string;
  price: number;
};
export type EntryKind = "purchase" | "settlement" | "expense" | "refund";
export const entry = pgTable(
  "shop_entry",
  {
    ...base(),
    kind: text("kind").$type<EntryKind>().notNull(),
    supplierId: text("supplier_id").references(() => supplier.id),
    invoiceId: text("invoice_id"),
    reference: text("reference").notNull().default(""),
    dueOn: date("due_on"),
    category: text("category"),
    note: text("note").notNull(),
    // Positive amounts for purchases, payments and expenses. Refunds are net of exchanges.
    amount: integer("amount").notNull(),
    paid: integer("paid").notNull(),
    cash: integer("cash").notNull(), // signed movement in the till
    profitDelta: integer("profit_delta").notNull().default(0),
    saleId: text("sale_id"),
    lineId: text("line_id"),
    qty: integer("qty"),
    lines: jsonb("lines").$type<InvoiceLine[]>().notNull().default([]),
    method: text("method").notNull(),
  },
  (t) => [
    index("entry_shop_date_idx").on(t.shopId, t.createdAt),
    index("entry_bill_idx").on(t.shopId, t.saleId),
    uniqueIndex("entry_invoice_idx")
      .on(t.supplierId, t.reference)
      .where(sql`${t.kind} = 'purchase' and ${t.reference} <> ''`),
  ]
);
export type DrawerTotals = { sales: number; repay: number; refunds: number; expenses: number; purchases: number };
export const shift = pgTable(
  "cash_shift",
  {
    ...base(),
    opening: integer("opening").notNull(),
    counted: integer("counted"),
    closedAt: timestamp("closed_at"),
    closedBy: text("closed_by"),
    closeId: text("close_id").unique(),
    note: text("note"),
    totals: jsonb("totals").$type<DrawerTotals>(),
  },
  (t) => [
    uniqueIndex("shift_active_idx")
      .on(t.shopId)
      .where(sql`${t.closedAt} is null`),
    index("shift_history_idx").on(t.shopId, t.createdAt),
  ]
);
