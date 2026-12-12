import { index, integer, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "./auth-schema";
import { shop } from "./shop-schema";
import type { PermOverrides } from "../permissions";

export const STAFF_ROLES = ["cashier", "manager"] as const;
export const STAFF_STATUSES = ["active", "disabled"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];
export type StaffStatus = (typeof STAFF_STATUSES)[number];

/**
 * A person who works the counter at a shop. Staff have no email login: the
 * owner signs a device in once, and staff switch on it with a 6-digit PIN.
 * The owner adds staff from the shop app; EasyPOS admins can only disable
 * them or reset their PIN.
 */
export const staff = pgTable(
  "staff",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    shopId: text("shop_id")
      .notNull()
      .references(() => shop.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    role: text("role").$type<StaffRole>().notNull().default("cashier"),
    /** Permissions switched away from the role preset (see lib/permissions.ts). */
    perms: jsonb("perms").$type<PermOverrides>().notNull().default({}),
    status: text("status").$type<StaffStatus>().notNull().default("active"),
    /** scrypt hash of the PIN (see lib/pin.ts). Never the PIN itself. */
    pinHash: text("pin_hash").notNull(),
    lastLoginAt: timestamp("last_login_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("staff_shop_idx").on(t.shopId)],
);

/**
 * Who did what to a shop, for support and trust. Rows are only ever added.
 * shopId is kept nullable so the "shop deleted" entry outlives the shop;
 * names are copied in so the history still reads after people are removed.
 */
export const auditLog = pgTable(
  "audit_log",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    shopId: text("shop_id").references(() => shop.id, { onDelete: "set null" }),
    actorId: text("actor_id").references(() => user.id, { onDelete: "set null" }),
    actorName: text("actor_name").notNull(),
    /** e.g. shop.created, shop.plan_changed, owner.password_reset */
    action: text("action").notNull(),
    detail: jsonb("detail").$type<Record<string, string | number | null>>(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("audit_log_shop_created_idx").on(t.shopId, t.createdAt)],
);

/** Internal notes about a shop (support calls, problems). Only admins see them. */
export const shopNote = pgTable(
  "shop_note",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    shopId: text("shop_id")
      .notNull()
      .references(() => shop.id, { onDelete: "cascade" }),
    authorId: text("author_id").references(() => user.id, { onDelete: "set null" }),
    authorName: text("author_name").notNull(),
    body: text("body").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("shop_note_shop_idx").on(t.shopId, t.createdAt)],
);

/**
 * A staff member signed in on a device with the shop email + PIN. The cookie
 * holds a random token; only its SHA-256 is stored here (the row id).
 * Disabling a staff member or changing their PIN deletes their rows.
 */
export const staffSession = pgTable(
  "staff_session",
  {
    id: text("id").primaryKey(),
    staffId: text("staff_id")
      .notNull()
      .references(() => staff.id, { onDelete: "cascade" }),
    shopId: text("shop_id")
      .notNull()
      .references(() => shop.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    lastSeenAt: timestamp("last_seen_at").defaultNow().notNull(),
    expiresAt: timestamp("expires_at").notNull(),
  },
  (t) => [index("staff_session_staff_idx").on(t.staffId)],
);

/** Failed PIN sign-ins per shop + client, to slow down guessing. */
export const pinAttempt = pgTable("pin_attempt", {
  key: text("key").primaryKey(),
  fails: integer("fails").default(0).notNull(),
  lockedUntil: timestamp("locked_until"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

/**
 * A subscription payment a shop made to Orange POS, recorded by an admin
 * (KBZPay / bank transfer, checked by hand). Each one extends shop.paidUntil
 * by `months`; `prevPaidUntil` lets the latest entry be undone exactly.
 * Shop name is copied so the record still reads after the shop is deleted.
 */
export const billingPayment = pgTable(
  "billing_payment",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    shopId: text("shop_id").references(() => shop.id, { onDelete: "set null" }),
    shopName: text("shop_name").notNull(),
    plan: text("plan").notNull(),
    months: integer("months").notNull(),
    /** Kyat received. */
    amount: integer("amount").notNull(),
    /** cash, kbzpay, wavepay, ayapay, bank */
    method: text("method").notNull(),
    /** Transaction / slip number, if any. */
    reference: text("reference"),
    note: text("note"),
    periodFrom: timestamp("period_from").notNull(),
    periodTo: timestamp("period_to").notNull(),
    prevPaidUntil: timestamp("prev_paid_until"),
    recordedBy: text("recorded_by").references(() => user.id, { onDelete: "set null" }),
    recordedByName: text("recorded_by_name").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("billing_payment_shop_idx").on(t.shopId, t.createdAt), index("billing_payment_created_idx").on(t.createdAt)],
);

export const ANNOUNCEMENT_TONES = ["info", "warning"] as const;
export type AnnouncementTone = (typeof ANNOUNCEMENT_TONES)[number];

/**
 * A message from Orange POS shown at the top of the shop app (new feature,
 * planned downtime, holiday hours). `audience` is "all" (older rows may name a retired plan).
 * Live while endedAt is null and endsAt is null or still ahead.
 */
export const announcement = pgTable(
  "announcement",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    title: text("title").notNull(),
    body: text("body"),
    tone: text("tone").$type<AnnouncementTone>().notNull().default("info"),
    audience: text("audience").notNull().default("all"),
    endsAt: timestamp("ends_at"),
    /** Set when an admin takes it down early. */
    endedAt: timestamp("ended_at"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdByName: text("created_by_name").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("announcement_created_idx").on(t.createdAt)],
);

/**
 * Platform-wide settings edited from the admin panel, one JSON value per key
 * (e.g. "plan_prices"). Read through cached helpers; see lib/plan-prices.ts.
 */
export const platformSetting = pgTable("platform_setting", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<unknown>().notNull(),
  updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const INVOICE_STATUSES = ["unpaid", "paid", "void"] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

/**
 * A bill EasyPOS sends a shop for its plan. Issued by hand (e.g. right after
 * opening the account) or made by recording a payment; recording a payment
 * settles the shop's open invoice. Shop and owner details are copied in so
 * the document never changes after it is sent. `token` makes the public,
 * unguessable link the owner opens (/invoice/<token>).
 */
export const invoice = pgTable(
  "invoice",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    /** Running number shown as INV-00001. */
    number: integer("number").generatedAlwaysAsIdentity().notNull().unique(),
    token: text("token").notNull().unique(),
    shopId: text("shop_id").references(() => shop.id, { onDelete: "set null" }),
    shopName: text("shop_name").notNull(),
    ownerName: text("owner_name").notNull(),
    ownerEmail: text("owner_email").notNull(),
    phone: text("phone"),
    plan: text("plan").notNull(),
    months: integer("months").notNull(),
    /** Kyat per month at the time of issue. */
    unitPrice: integer("unit_price").notNull(),
    /** Kyat billed (may differ from unitPrice × months after a discount). */
    amount: integer("amount").notNull(),
    periodFrom: timestamp("period_from").notNull(),
    periodTo: timestamp("period_to").notNull(),
    status: text("status").$type<InvoiceStatus>().notNull().default("unpaid"),
    /** "issued" by hand, or made by a "payment" record. */
    origin: text("origin").$type<"issued" | "payment">().notNull().default("issued"),
    dueAt: timestamp("due_at").notNull(),
    paidAt: timestamp("paid_at"),
    paymentId: text("payment_id").references(() => billingPayment.id, { onDelete: "set null" }),
    method: text("method"),
    note: text("note"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdByName: text("created_by_name").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("invoice_shop_idx").on(t.shopId, t.createdAt), index("invoice_created_idx").on(t.createdAt)],
);
