CREATE TABLE "delivery" (
	"id" text PRIMARY KEY NOT NULL,
	"shop_id" text NOT NULL,
	"sale_id" text,
	"customer_id" text,
	"name" text NOT NULL,
	"phone" text,
	"address" text,
	"items" text,
	"courier" text,
	"courier_phone" text,
	"tracking_no" text,
	"cod" integer DEFAULT 0 NOT NULL,
	"fee" integer DEFAULT 0 NOT NULL,
	"fee_by" text DEFAULT 'customer' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"cod_settled_at" timestamp,
	"note" text,
	"history" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "delivery" ADD CONSTRAINT "delivery_shop_id_shop_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shop"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "delivery" ADD CONSTRAINT "delivery_sale_id_sale_id_fk" FOREIGN KEY ("sale_id") REFERENCES "public"."sale"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "delivery" ADD CONSTRAINT "delivery_customer_id_customer_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customer"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "delivery_shop_status_idx" ON "delivery" USING btree ("shop_id","status","created_at");--> statement-breakpoint
CREATE INDEX "delivery_sale_idx" ON "delivery" USING btree ("sale_id");