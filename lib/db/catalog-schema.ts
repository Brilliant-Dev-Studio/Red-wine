import { date, doublePrecision, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { staff } from "./admin-schema";
import { shop } from "./shop-schema";

export const ITEM_KINDS = ["product", "service"] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const shopId = () =>
  text("shop_id")
    .notNull()
    .references(() => shop.id, { onDelete: "cascade" });

/** A shop's own grouping of items (drinks, snacks, hair, ...). */
export const category = pgTable(
  "category",
  {
    id: id(),
    shopId: shopId(),
    name: text("name").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [uniqueIndex("category_shop_name_idx").on(t.shopId, t.name)],
);

/** Up to two variant options, e.g. Size: S/M/L and အရောင်: အဖြူ/အမည်း. */
export type VariantOption = { name: string; values: string[] };

/** Something a shop sells: a stocked product or a service (haircut, repair). */
export const catalogItem = pgTable(
  "catalog_item",
  {
    id: id(),
    shopId: shopId(),
    kind: text("kind").$type<ItemKind>().notNull(),
    name: text("name").notNull(),
    categoryId: text("category_id").references(() => category.id, { onDelete: "set null" }),
    /** Selling price in kyat. */
    price: integer("price").notNull(),
    /** Buying cost per unit in kyat (0 for most services). */
    cost: integer("cost").default(0).notNull(),
    /** Price for wholesale customers, if different. */
    wholesalePrice: integer("wholesale_price"),
    /**
     * Units on hand. Null for services, which aren't stocked. For an item
     * with variants this is the sum of its variants' stock (kept in sync).
     */
    stock: integer("stock"),
    /** Warn when stock falls to this many or fewer. */
    lowStockAt: integer("low_stock_at").default(5).notNull(),
    unit: text("unit").default("ခု").notNull(),
    barcode: text("barcode"),
    /** Short code customers type in Live-selling comments, e.g. "A12". */
    liveCode: text("live_code"),
    expiresOn: date("expires_on"),
    imageUrl: text("image_url"),
    /** Variant options; empty when the item has no variants. */
    options: jsonb("options").$type<VariantOption[]>().default([]).notNull(),
    /** Services: how long it takes, in minutes. */
    durationMin: integer("duration_min"),
    /** Services: staff commission, percent of the price. */
    commissionPct: integer("commission_pct"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [
    index("catalog_item_shop_idx").on(t.shopId),
    index("catalog_item_kind_name_idx").on(t.kind, t.name),
    index("catalog_item_barcode_idx").on(t.shopId, t.barcode),
  ],
);

/**
 * A shop's reusable list of option values, e.g. "အင်္ကျီ size" = Size: S, M, L, XL.
 * Linked categories get it filled in automatically when a new product is added;
 * the item then keeps its own copy (editing the list never rewrites items).
 */
export const optionSet = pgTable(
  "option_set",
  {
    id: id(),
    shopId: shopId(),
    /** What the shop calls the list ("အင်္ကျီ size", "ဖိနပ် size"). */
    name: text("name").notNull(),
    /** Option name it fills in on the item ("Size", "အရောင်"). */
    option: text("option").notNull(),
    values: jsonb("values").$type<string[]>().notNull(),
    /** Categories it is filled in for. */
    categoryIds: jsonb("category_ids").$type<string[]>().default([]).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [uniqueIndex("option_set_shop_name_idx").on(t.shopId, t.name)],
);

/** One sellable combination of an item's options, e.g. "M / အမည်း", with its own stock. */
export const itemVariant = pgTable(
  "item_variant",
  {
    id: id(),
    itemId: text("item_id")
      .notNull()
      .references(() => catalogItem.id, { onDelete: "cascade" }),
    shopId: shopId(),
    /** Option values in the item's option order, e.g. ["M", "အမည်း"]. */
    values: jsonb("values").$type<string[]>().notNull(),
    /** Overrides the item's price when set. */
    price: integer("price"),
    stock: integer("stock").default(0).notNull(),
    barcode: text("barcode"),
    sort: integer("sort").default(0).notNull(),
  },
  (t) => [index("item_variant_item_idx").on(t.itemId), index("item_variant_barcode_idx").on(t.shopId, t.barcode)],
);

/**
 * A bigger unit an item is also sold in, e.g. ကတ် = 6 ဘူး, ဖာ = 24 ဘူး.
 * Stock is always kept in the item's base unit (catalog_item.unit);
 * selling 1 ဖာ takes `factor` base units off the stock.
 */
export const itemUnit = pgTable(
  "item_unit",
  {
    id: id(),
    itemId: text("item_id")
      .notNull()
      .references(() => catalogItem.id, { onDelete: "cascade" }),
    shopId: shopId(),
    name: text("name").notNull(),
    /** How many base units are in one of this unit. */
    factor: integer("factor").notNull(),
    /** Selling price for one of this unit, in kyat. */
    price: integer("price").notNull(),
    barcode: text("barcode"),
    sort: integer("sort").default(0).notNull(),
  },
  (t) => [index("item_unit_item_idx").on(t.itemId), index("item_unit_barcode_idx").on(t.shopId, t.barcode)],
);

/**
 * A selling price or buying cost that changed (item, variant or pack unit),
 * for the price history on the product page. Sales keep their own price, so
 * this is only a record of when and by how much a price moved.
 */
export const priceChange = pgTable(
  "price_change",
  {
    id: id(),
    shopId: shopId(),
    itemId: text("item_id")
      .notNull()
      .references(() => catalogItem.id, { onDelete: "cascade" }),
    /** Set for a variant's price; null for the item itself. */
    variantId: text("variant_id"),
    /** Set for a pack unit's price; null for the item itself. */
    unitId: text("unit_id"),
    /** What the line was called then, e.g. "ကြက်ဥ · ကတ်". */
    label: text("label").notNull(),
    field: text("field").$type<"price" | "cost">().notNull(),
    before: integer("before").notNull(),
    after: integer("after").notNull(),
    /** Who changed it (owner or staff name). */
    by: text("by"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("price_change_item_idx").on(t.itemId, t.createdAt), index("price_change_shop_idx").on(t.shopId, t.createdAt)],
);

/** A shop's customer. Needed for credit (အကြွေး); walk-in sales have none. */
export const customer = pgTable(
  "customer",
  {
    id: id(),
    shopId: shopId(),
    name: text("name").notNull(),
    phone: text("phone"),
    /** Delivery address, for online / delivery shops. */
    address: text("address"),
    note: text("note"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("customer_shop_idx").on(t.shopId)],
);

/**
 * One completed order. `total` and `cost` are the sums of its lines, copied
 * here so dashboards don't have to join; `due` is the part not paid at the
 * till, which becomes the customer's credit until repaid.
 */
/** A charge added on top of a bill. `delivery` marks it as the delivery fee (ပို့ခ). */
export type SaleExtra = { label: string; amount: number; delivery?: boolean };

export const sale = pgTable(
  "sale",
  {
    id: id(),
    shopId: shopId(),
    customerId: text("customer_id").references(() => customer.id, { onDelete: "set null" }),
    staffId: text("staff_id").references(() => staff.id, { onDelete: "set null" }),
    /** Per-shop running receipt number (#1, #2 …). Null for imported/demo history. */
    receiptNo: integer("receipt_no"),
    /** Order total in kyat, after the discount. */
    total: integer("total").notNull(),
    /** Discount taken off the line sum, in kyat. */
    discount: integer("discount").default(0).notNull(),
    /** What the goods cost the shop, in kyat (total − cost = gross profit). */
    cost: integer("cost").default(0).notNull(),
    /** Unpaid part of the total, in kyat. */
    due: integer("due").default(0).notNull(),
    /** When unpaid credit should be settled by. */
    dueAt: timestamp("due_at"),
    itemCount: integer("item_count").notNull().default(1),
    /** Extra charges added to the bill (delivery, packing …); already in total. */
    extras: jsonb("extras").$type<SaleExtra[]>().notNull().default([]),
    note: text("note"),
    /** Tip given on top of the total (not revenue), and who it is for. */
    tip: integer("tip").default(0).notNull(),
    tipStaffId: text("tip_staff_id").references(() => staff.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("sale_shop_created_idx").on(t.shopId, t.createdAt),
    index("sale_created_idx").on(t.createdAt),
    index("sale_customer_idx").on(t.customerId),
  ],
);

/** A line of a sale. Name, price and cost are copied so later edits don't rewrite history. */
export const saleItem = pgTable(
  "sale_item",
  {
    id: id(),
    saleId: text("sale_id")
      .notNull()
      .references(() => sale.id, { onDelete: "cascade" }),
    shopId: shopId(),
    itemId: text("item_id").references(() => catalogItem.id, { onDelete: "set null" }),
    variantId: text("variant_id").references(() => itemVariant.id, { onDelete: "set null" }),
    /** Unit sold in (ဖာ) and how many base units that is; qty counts this unit. */
    unitName: text("unit_name"),
    unitFactor: integer("unit_factor").default(1).notNull(),
    /** Item name, with the variant appended ("အင်္ကျီ · M / အမည်း"). */
    name: text("name").notNull(),
    qty: integer("qty").notNull(),
    price: integer("price").notNull(),
    cost: integer("cost").default(0).notNull(),
    /** Who did this line (services) and what they earned on it, in kyat. */
    staffId: text("staff_id").references(() => staff.id, { onDelete: "set null" }),
    commission: integer("commission").default(0).notNull(),
  },
  (t) => [index("sale_item_staff_idx").on(t.shopId, t.staffId), index("sale_item_sale_idx").on(t.saleId), index("sale_item_shop_item_idx").on(t.shopId, t.itemId)],
);

export const PAYMENT_METHODS = ["cash", "kbzpay", "wavepay", "ayapay", "bank"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/**
 * Money received. With a saleId it was paid at the till; without one it is a
 * customer paying back credit.
 */
export const payment = pgTable(
  "payment",
  {
    id: id(),
    shopId: shopId(),
    saleId: text("sale_id").references(() => sale.id, { onDelete: "cascade" }),
    customerId: text("customer_id").references(() => customer.id, { onDelete: "set null" }),
    method: text("method").$type<PaymentMethod>().notNull(),
    amount: integer("amount").notNull(),
    /** `sale`: taken at the till. `repay`: paid back later against credit. */
    kind: text("kind").$type<"sale" | "repay">().default("sale").notNull(),
    /** One repayment can settle several bills; its rows share this id. */
    repayId: text("repay_id"),
    /**
     * Paid in another currency (cash): its code, what the customer handed
     * over (that currency's smallest units), the rate used (shop currency per
     * 1 whole foreign unit) and the change given back in the shop currency.
     * `amount` is still the shop-currency value counted against the bill.
     */
    fxCurrency: text("fx_currency"),
    fxAmount: integer("fx_amount"),
    fxRate: doublePrecision("fx_rate"),
    fxChange: integer("fx_change"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("payment_shop_created_idx").on(t.shopId, t.createdAt),
    index("payment_customer_idx").on(t.customerId),
    index("payment_repay_idx").on(t.shopId, t.kind, t.createdAt),
  ],
);

export const TICKET_STATUSES = ["waiting", "serving", "ready", "paid", "cancelled"] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

/** A line on an open ticket: what, how many, and who does it. Priced at checkout. */
export type TicketLine = { itemId: string; variantId: string | null; unitId: string | null; qty: number; staffId: string | null };

/**
 * An open order for a service shop: a customer waiting or in the chair.
 * Queued → serving → ready → paid (becomes a sale) or cancelled.
 */
export const ticket = pgTable(
  "ticket",
  {
    id: id(),
    shopId: shopId(),
    /** Per-shop number for the day (Yangon), called out to the customer. */
    number: integer("number").notNull(),
    customerId: text("customer_id").references(() => customer.id, { onDelete: "set null" }),
    /** Walk-in name when there is no customer record. */
    name: text("name"),
    note: text("note"),
    lines: jsonb("lines").$type<TicketLine[]>().notNull().default([]),
    status: text("status").$type<TicketStatus>().notNull().default("waiting"),
    saleId: text("sale_id").references(() => sale.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    startedAt: timestamp("started_at"),
    finishedAt: timestamp("finished_at"),
  },
  (t) => [index("ticket_shop_status_idx").on(t.shopId, t.status, t.createdAt)],
);

export const PENDING_STATUSES = ["open", "paid", "cancelled"] as const;
export type PendingStatus = (typeof PENDING_STATUSES)[number];

/**
 * A bill put on hold at the till (customer still shopping, waiting to pay,
 * order not final). It keeps the lines, discount, extra charges and note so
 * it can be opened, changed and paid later; paying turns it into a sale.
 * Prices are taken at checkout, like a ticket.
 */
export const pendingBill = pgTable(
  "pending_bill",
  {
    id: id(),
    shopId: shopId(),
    /** Per-shop running number, shown as P-12. */
    number: integer("number").notNull(),
    customerId: text("customer_id").references(() => customer.id, { onDelete: "set null" }),
    /** A label when there is no customer record ("Table 3", "ကိုအောင် ဖုန်းမှာ"). */
    name: text("name"),
    note: text("note"),
    lines: jsonb("lines").$type<TicketLine[]>().notNull().default([]),
    discount: integer("discount").default(0).notNull(),
    extras: jsonb("extras").$type<SaleExtra[]>().notNull().default([]),
    status: text("status").$type<PendingStatus>().notNull().default("open"),
    saleId: text("sale_id").references(() => sale.id, { onDelete: "set null" }),
    /** Who put it on hold (owner or staff name). */
    createdBy: text("created_by"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [index("pending_bill_shop_status_idx").on(t.shopId, t.status, t.updatedAt)],
);

export const APPOINTMENT_STATUSES = ["booked", "arrived", "done", "no_show", "cancelled"] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

/**
 * A booking: who is coming, when, for which services and with whom.
 * Checking in turns it into a queue ticket.
 */
export const appointment = pgTable(
  "appointment",
  {
    id: id(),
    shopId: shopId(),
    customerId: text("customer_id").references(() => customer.id, { onDelete: "set null" }),
    /** Name / phone for someone without a customer record. */
    name: text("name"),
    phone: text("phone"),
    staffId: text("staff_id").references(() => staff.id, { onDelete: "set null" }),
    /** Catalogue item ids (services, usually). */
    itemIds: jsonb("item_ids").$type<string[]>().notNull().default([]),
    startsAt: timestamp("starts_at").notNull(),
    durationMin: integer("duration_min").notNull().default(30),
    status: text("status").$type<AppointmentStatus>().notNull().default("booked"),
    note: text("note"),
    ticketId: text("ticket_id").references(() => ticket.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("appointment_shop_starts_idx").on(t.shopId, t.startsAt)],
);

/**
 * Why stock changed. `purchase` / `return` add, `damage` / `defect` /
 * `expired` / `lost` / `use` take away, `count` sets it after a stock-take,
 * `sale` is written by checkout. `transfer_out` / `transfer_in` move stock
 * between an owner's shops (see stockTransfer).
 */
export const STOCK_REASONS = ["purchase", "return", "damage", "defect", "expired", "lost", "use", "count", "sale", "transfer_out", "transfer_in"] as const;
export type StockReason = (typeof STOCK_REASONS)[number];
/** "Product error": stock written off because it broke, came faulty or went out of date. */
export const ERROR_REASONS = ["damage", "defect", "expired"] as const satisfies readonly StockReason[];
export type ErrorReason = (typeof ERROR_REASONS)[number];

/** Every change to an item's (or variant's) stock, in base units. */
export const stockMove = pgTable(
  "stock_move",
  {
    id: id(),
    shopId: shopId(),
    itemId: text("item_id")
      .notNull()
      .references(() => catalogItem.id, { onDelete: "cascade" }),
    variantId: text("variant_id").references(() => itemVariant.id, { onDelete: "set null" }),
    /** + in, − out (base units). */
    change: integer("change").notNull(),
    /** Stock of the item/variant right after this move. */
    after: integer("after").notNull(),
    reason: text("reason").$type<StockReason>().notNull(),
    /** Buying cost per base unit: what was paid (purchases) or what was lost (error write-offs). */
    unitCost: integer("unit_cost"),
    note: text("note"),
    saleId: text("sale_id").references(() => sale.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("stock_move_shop_idx").on(t.shopId, t.createdAt), index("stock_move_item_idx").on(t.itemId, t.createdAt)],
);

/**
 * Stock sent from one of an owner's shops to another (main ⇄ branch, or
 * branch ⇄ branch). Sending takes the stock off the sender at once; the
 * receiver adds what actually arrived. Until then it is "on the way".
 * The sender can cancel while it is on the way, which puts the stock back.
 */
export const TRANSFER_STATUSES = ["sent", "received", "cancelled"] as const;
export type TransferStatus = (typeof TRANSFER_STATUSES)[number];

export const stockTransfer = pgTable(
  "stock_transfer",
  {
    id: id(),
    /** The owner both shops belong to; numbers run per owner. */
    ownerId: text("owner_id").notNull(),
    no: integer("no").notNull(),
    fromShopId: text("from_shop_id")
      .notNull()
      .references(() => shop.id, { onDelete: "cascade" }),
    toShopId: text("to_shop_id")
      .notNull()
      .references(() => shop.id, { onDelete: "cascade" }),
    status: text("status").$type<TransferStatus>().notNull().default("sent"),
    note: text("note"),
    /** Base units sent, and their buying cost in the sender's books. */
    totalQty: integer("total_qty").notNull(),
    totalCost: integer("total_cost").notNull(),
    sentBy: text("sent_by").notNull(),
    sentAt: timestamp("sent_at").defaultNow().notNull(),
    receivedBy: text("received_by"),
    receivedAt: timestamp("received_at"),
    receiveNote: text("receive_note"),
    cancelledBy: text("cancelled_by"),
    cancelledAt: timestamp("cancelled_at"),
  },
  (t) => [
    uniqueIndex("stock_transfer_owner_no_idx").on(t.ownerId, t.no),
    index("stock_transfer_from_idx").on(t.fromShopId, t.status, t.sentAt),
    index("stock_transfer_to_idx").on(t.toShopId, t.status, t.sentAt),
  ],
);

/**
 * One item (or variant) on a transfer, in base units. Name, variant, barcode
 * and unit are copied at send time; the receiving shop's matching item is
 * found by barcode, then name, and saved in `toItemId` / `toVariantId`.
 */
export const stockTransferLine = pgTable(
  "stock_transfer_line",
  {
    id: id(),
    transferId: text("transfer_id")
      .notNull()
      .references(() => stockTransfer.id, { onDelete: "cascade" }),
    fromItemId: text("from_item_id").references(() => catalogItem.id, { onDelete: "set null" }),
    fromVariantId: text("from_variant_id").references(() => itemVariant.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    /** Variant values joined, e.g. "M / အမည်း". */
    variant: text("variant"),
    barcode: text("barcode"),
    unit: text("unit").notNull(),
    qty: integer("qty").notNull(),
    unitCost: integer("unit_cost").notNull(),
    /** What arrived; null until received. Less than `qty` = short. */
    receivedQty: integer("received_qty"),
    toItemId: text("to_item_id").references(() => catalogItem.id, { onDelete: "set null" }),
    toVariantId: text("to_variant_id").references(() => itemVariant.id, { onDelete: "set null" }),
    sort: integer("sort").default(0).notNull(),
  },
  (t) => [index("stock_transfer_line_transfer_idx").on(t.transferId)],
);

/**
 * Where a parcel is: packed and waiting → handed to the courier → delivered,
 * or came back. `cancelled` hides it from the open lists.
 */
export const DELIVERY_STATUSES = ["pending", "sent", "delivered", "returned", "cancelled"] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];
/**
 * Who pays the delivery fee: already on the bill (shop income, counted in
 * extras), the rider collects it from the customer (added to COD, not shop
 * money), or the shop pays it (a cost).
 */
export const FEE_BY = ["bill", "rider", "shop"] as const;
export type FeeBy = (typeof FEE_BY)[number];

export type DeliveryEvent = { s: DeliveryStatus | "cod"; at: string; by: string };
/** One product in a parcel, linked to the catalogue (name kept so it still reads if the item is deleted). */
export type DeliveryLine = { itemId: string | null; variantId: string | null; name: string; qty: number; unit: string | null };

/**
 * A parcel sent to a customer: what, to whom, which courier / rider took it,
 * the cash to collect on delivery, and every status change with who made it.
 * Recipient details are copied in so the record still reads after edits elsewhere.
 */
export const delivery = pgTable(
  "delivery",
  {
    id: id(),
    shopId: shopId(),
    saleId: text("sale_id").references(() => sale.id, { onDelete: "set null" }),
    customerId: text("customer_id").references(() => customer.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    phone: text("phone"),
    address: text("address"),
    /** What is in the parcel, as shown on the list ("ကော်ဖီ ×2၊ ဘီစကွတ်"). */
    items: text("items"),
    /** The same parcel as catalogue lines, so a product page can list its deliveries. */
    lines: jsonb("lines").$type<DeliveryLine[]>().notNull().default([]),
    /** Courier company or rider it was handed to. */
    courier: text("courier"),
    courierPhone: text("courier_phone"),
    trackingNo: text("tracking_no"),
    /** Cash the courier collects from the customer, in kyat (0 = already paid). */
    cod: integer("cod").default(0).notNull(),
    /** Delivery fee in kyat, and who pays it. */
    fee: integer("fee").default(0).notNull(),
    feeBy: text("fee_by").$type<FeeBy>().default("rider").notNull(),
    status: text("status").$type<DeliveryStatus>().default("pending").notNull(),
    /** When the courier handed the COD money over to the shop. */
    codSettledAt: timestamp("cod_settled_at"),
    note: text("note"),
    history: jsonb("history").$type<DeliveryEvent[]>().notNull().default([]),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [index("delivery_shop_status_idx").on(t.shopId, t.status, t.createdAt), index("delivery_sale_idx").on(t.saleId)],
);
