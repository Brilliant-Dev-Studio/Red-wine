CREATE TABLE "category" (
	"id" text PRIMARY KEY NOT NULL,
	"shop_id" text NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "item_variant" (
	"id" text PRIMARY KEY NOT NULL,
	"item_id" text NOT NULL,
	"shop_id" text NOT NULL,
	"values" jsonb NOT NULL,
	"price" integer,
	"stock" integer DEFAULT 0 NOT NULL,
	"barcode" text,
	"sort" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "catalog_item" ADD COLUMN "category_id" text;--> statement-breakpoint
ALTER TABLE "catalog_item" ADD COLUMN "wholesale_price" integer;--> statement-breakpoint
ALTER TABLE "catalog_item" ADD COLUMN "unit" text DEFAULT 'ခု' NOT NULL;--> statement-breakpoint
ALTER TABLE "catalog_item" ADD COLUMN "barcode" text;--> statement-breakpoint
ALTER TABLE "catalog_item" ADD COLUMN "live_code" text;--> statement-breakpoint
ALTER TABLE "catalog_item" ADD COLUMN "expires_on" date;--> statement-breakpoint
ALTER TABLE "catalog_item" ADD COLUMN "image_url" text;--> statement-breakpoint
ALTER TABLE "catalog_item" ADD COLUMN "options" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "catalog_item" ADD COLUMN "duration_min" integer;--> statement-breakpoint
ALTER TABLE "catalog_item" ADD COLUMN "commission_pct" integer;--> statement-breakpoint
ALTER TABLE "catalog_item" ADD COLUMN "updated_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "sale_item" ADD COLUMN "variant_id" text;--> statement-breakpoint
ALTER TABLE "category" ADD CONSTRAINT "category_shop_id_shop_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shop"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_variant" ADD CONSTRAINT "item_variant_item_id_catalog_item_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."catalog_item"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_variant" ADD CONSTRAINT "item_variant_shop_id_shop_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shop"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "category_shop_name_idx" ON "category" USING btree ("shop_id","name");--> statement-breakpoint
CREATE INDEX "item_variant_item_idx" ON "item_variant" USING btree ("item_id");--> statement-breakpoint
CREATE INDEX "item_variant_barcode_idx" ON "item_variant" USING btree ("shop_id","barcode");--> statement-breakpoint
ALTER TABLE "catalog_item" ADD CONSTRAINT "catalog_item_category_id_category_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."category"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sale_item" ADD CONSTRAINT "sale_item_variant_id_item_variant_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."item_variant"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "catalog_item_barcode_idx" ON "catalog_item" USING btree ("shop_id","barcode");