CREATE TABLE "billing_payment" (
	"id" text PRIMARY KEY NOT NULL,
	"shop_id" text,
	"shop_name" text NOT NULL,
	"plan" text NOT NULL,
	"months" integer NOT NULL,
	"amount" integer NOT NULL,
	"method" text NOT NULL,
	"reference" text,
	"note" text,
	"period_from" timestamp NOT NULL,
	"period_to" timestamp NOT NULL,
	"prev_paid_until" timestamp,
	"recorded_by" text,
	"recorded_by_name" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "shop" ADD COLUMN "paid_until" timestamp;--> statement-breakpoint
ALTER TABLE "billing_payment" ADD CONSTRAINT "billing_payment_shop_id_shop_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shop"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "billing_payment" ADD CONSTRAINT "billing_payment_recorded_by_user_id_fk" FOREIGN KEY ("recorded_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "billing_payment_shop_idx" ON "billing_payment" USING btree ("shop_id","created_at");--> statement-breakpoint
CREATE INDEX "billing_payment_created_idx" ON "billing_payment" USING btree ("created_at");