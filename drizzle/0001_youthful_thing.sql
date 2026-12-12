CREATE TABLE "shop" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"business_type" text NOT NULL,
	"plan" text NOT NULL,
	"status" text DEFAULT 'demo' NOT NULL,
	"trial_ends_at" timestamp,
	"phone" text,
	"owner_id" text NOT NULL,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "shop" ADD CONSTRAINT "shop_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop" ADD CONSTRAINT "shop_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "shop_owner_idx" ON "shop" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "shop_status_idx" ON "shop" USING btree ("status");--> statement-breakpoint
CREATE INDEX "shop_created_at_idx" ON "shop" USING btree ("created_at");