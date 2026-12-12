CREATE TABLE "price_change" (
	"id" text PRIMARY KEY NOT NULL,
	"shop_id" text NOT NULL,
	"item_id" text NOT NULL,
	"variant_id" text,
	"unit_id" text,
	"label" text NOT NULL,
	"field" text NOT NULL,
	"before" integer NOT NULL,
	"after" integer NOT NULL,
	"by" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "price_change" ADD CONSTRAINT "price_change_shop_id_shop_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shop"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "price_change" ADD CONSTRAINT "price_change_item_id_catalog_item_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."catalog_item"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "price_change_item_idx" ON "price_change" USING btree ("item_id","created_at");--> statement-breakpoint
CREATE INDEX "price_change_shop_idx" ON "price_change" USING btree ("shop_id","created_at");