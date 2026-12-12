ALTER TABLE "sale" ADD COLUMN "receipt_no" integer;--> statement-breakpoint
ALTER TABLE "sale" ADD COLUMN "discount" integer DEFAULT 0 NOT NULL;