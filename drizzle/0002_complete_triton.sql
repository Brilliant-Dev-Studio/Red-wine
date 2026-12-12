CREATE TABLE "catalog_item" (
	"id" text PRIMARY KEY NOT NULL,
	"shop_id" text NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"price" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sale" (
	"id" text PRIMARY KEY NOT NULL,
	"shop_id" text NOT NULL,
	"total" integer NOT NULL,
	"item_count" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "catalog_item" ADD CONSTRAINT "catalog_item_shop_id_shop_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shop"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sale" ADD CONSTRAINT "sale_shop_id_shop_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shop"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "catalog_item_shop_idx" ON "catalog_item" USING btree ("shop_id");--> statement-breakpoint
CREATE INDEX "catalog_item_kind_name_idx" ON "catalog_item" USING btree ("kind","name");--> statement-breakpoint
CREATE INDEX "sale_shop_created_idx" ON "sale" USING btree ("shop_id","created_at");--> statement-breakpoint
CREATE INDEX "sale_created_idx" ON "sale" USING btree ("created_at");