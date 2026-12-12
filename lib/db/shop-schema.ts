import { relations } from "drizzle-orm";
import { index, jsonb, pgTable, text, timestamp, type AnyPgColumn } from "drizzle-orm/pg-core";
import type { ShopSettings } from "../shop-settings";
import { user } from "./auth-schema";

export const BUSINESS_TYPES = ["retail", "online", "service"] as const;
export const SHOP_STATUSES = ["demo", "active", "suspended"] as const;

export type BusinessType = (typeof BUSINESS_TYPES)[number];
export type ShopStatus = (typeof SHOP_STATUSES)[number];

/**
 * A shop on EasyPOS. Created only by a platform admin, together with its
 * owner's login (a Better Auth user with role "user"). One owner can run
 * several shops: a branch (ဆိုင်ခွဲ) is a full shop of its own (package, billing,
 * staff, stock) whose parentId points at the owner's main shop.
 */
export const shop = pgTable(
  "shop",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    name: text("name").notNull(),
    businessType: text("business_type").$type<BusinessType>().notNull(),
    status: text("status").$type<ShopStatus>().notNull().default("demo"),
    /** End of the free demo; null once the shop has paid. */
    trialEndsAt: timestamp("trial_ends_at"),
    /** Paid up to this time (set by recording a subscription payment); null = no payment recorded yet. */
    paidUntil: timestamp("paid_until"),
    phone: text("phone"),
    address: text("address"),
    /** Owner preferences (receipt, payment methods …); read via shopSettings(). */
    settings: jsonb("settings").$type<Partial<ShopSettings>>().notNull().default({}),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    /** Main shop this one is a branch of; null for a main shop. */
    parentId: text("parent_id").references((): AnyPgColumn => shop.id, { onDelete: "set null" }),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [
    index("shop_owner_idx").on(t.ownerId),
    index("shop_parent_idx").on(t.parentId),
    index("shop_status_idx").on(t.status),
    index("shop_created_at_idx").on(t.createdAt),
  ],
);

export const shopRelations = relations(shop, ({ one }) => ({
  owner: one(user, { fields: [shop.ownerId], references: [user.id] }),
}));
