CREATE TABLE "stock_transfer" (
	"id" text PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL,
	"no" integer NOT NULL,
	"from_shop_id" text NOT NULL,
	"to_shop_id" text NOT NULL,
	"status" text DEFAULT 'sent' NOT NULL,
	"note" text,
	"total_qty" integer NOT NULL,
	"total_cost" integer NOT NULL,
	"sent_by" text NOT NULL,
	"sent_at" timestamp DEFAULT now() NOT NULL,
	"received_by" text,
	"received_at" timestamp,
	"receive_note" text,
	"cancelled_by" text,
	"cancelled_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "stock_transfer_line" (
	"id" text PRIMARY KEY NOT NULL,
	"transfer_id" text NOT NULL,
	"from_item_id" text,
	"from_variant_id" text,
	"name" text NOT NULL,
	"variant" text,
	"barcode" text,
	"unit" text NOT NULL,
	"qty" integer NOT NULL,
	"unit_cost" integer NOT NULL,
	"received_qty" integer,
	"to_item_id" text,
	"to_variant_id" text,
	"sort" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "stock_transfer" ADD CONSTRAINT "stock_transfer_from_shop_id_shop_id_fk" FOREIGN KEY ("from_shop_id") REFERENCES "public"."shop"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_transfer" ADD CONSTRAINT "stock_transfer_to_shop_id_shop_id_fk" FOREIGN KEY ("to_shop_id") REFERENCES "public"."shop"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_transfer_line" ADD CONSTRAINT "stock_transfer_line_transfer_id_stock_transfer_id_fk" FOREIGN KEY ("transfer_id") REFERENCES "public"."stock_transfer"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_transfer_line" ADD CONSTRAINT "stock_transfer_line_from_item_id_catalog_item_id_fk" FOREIGN KEY ("from_item_id") REFERENCES "public"."catalog_item"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_transfer_line" ADD CONSTRAINT "stock_transfer_line_from_variant_id_item_variant_id_fk" FOREIGN KEY ("from_variant_id") REFERENCES "public"."item_variant"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_transfer_line" ADD CONSTRAINT "stock_transfer_line_to_item_id_catalog_item_id_fk" FOREIGN KEY ("to_item_id") REFERENCES "public"."catalog_item"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_transfer_line" ADD CONSTRAINT "stock_transfer_line_to_variant_id_item_variant_id_fk" FOREIGN KEY ("to_variant_id") REFERENCES "public"."item_variant"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "stock_transfer_owner_no_idx" ON "stock_transfer" USING btree ("owner_id","no");--> statement-breakpoint
CREATE INDEX "stock_transfer_from_idx" ON "stock_transfer" USING btree ("from_shop_id","status","sent_at");--> statement-breakpoint
CREATE INDEX "stock_transfer_to_idx" ON "stock_transfer" USING btree ("to_shop_id","status","sent_at");--> statement-breakpoint
CREATE INDEX "stock_transfer_line_transfer_idx" ON "stock_transfer_line" USING btree ("transfer_id");