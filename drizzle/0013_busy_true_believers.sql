ALTER TABLE "payment" ADD COLUMN "kind" text DEFAULT 'sale' NOT NULL;--> statement-breakpoint
ALTER TABLE "payment" ADD COLUMN "repay_id" text;--> statement-breakpoint
CREATE INDEX "payment_repay_idx" ON "payment" USING btree ("shop_id","kind","created_at");