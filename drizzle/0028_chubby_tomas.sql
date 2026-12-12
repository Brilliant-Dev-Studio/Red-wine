ALTER TABLE "shop" ADD COLUMN "parent_id" text;--> statement-breakpoint
ALTER TABLE "shop" ADD CONSTRAINT "shop_parent_id_shop_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."shop"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "shop_parent_idx" ON "shop" USING btree ("parent_id");