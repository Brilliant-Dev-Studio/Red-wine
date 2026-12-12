CREATE TABLE "item_unit" (
	"id" text PRIMARY KEY NOT NULL,
	"item_id" text NOT NULL,
	"shop_id" text NOT NULL,
	"name" text NOT NULL,
	"factor" integer NOT NULL,
	"price" integer NOT NULL,
	"barcode" text,
	"sort" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sale_item" ADD COLUMN "unit_name" text;--> statement-breakpoint
ALTER TABLE "sale_item" ADD COLUMN "unit_factor" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "item_unit" ADD CONSTRAINT "item_unit_item_id_catalog_item_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."catalog_item"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_unit" ADD CONSTRAINT "item_unit_shop_id_shop_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shop"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "item_unit_item_idx" ON "item_unit" USING btree ("item_id");--> statement-breakpoint
CREATE INDEX "item_unit_barcode_idx" ON "item_unit" USING btree ("shop_id","barcode");