ALTER TABLE "delivery" ALTER COLUMN "fee_by" SET DEFAULT 'rider';--> statement-breakpoint
UPDATE "delivery" SET "fee_by" = 'rider' WHERE "fee_by" = 'customer';
