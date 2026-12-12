ALTER TABLE "payment" ADD COLUMN "fx_currency" text;--> statement-breakpoint
ALTER TABLE "payment" ADD COLUMN "fx_amount" integer;--> statement-breakpoint
ALTER TABLE "payment" ADD COLUMN "fx_rate" double precision;--> statement-breakpoint
ALTER TABLE "payment" ADD COLUMN "fx_change" integer;