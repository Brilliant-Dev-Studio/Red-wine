CREATE TABLE "shop_entry" (
	"id" text PRIMARY KEY NOT NULL,
	"shop_id" text NOT NULL,
	"actor_id" text NOT NULL,
	"by" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"kind" text NOT NULL,
	"supplier_id" text,
	"invoice_id" text,
	"reference" text DEFAULT '' NOT NULL,
	"due_on" date,
	"category" text,
	"note" text NOT NULL,
	"amount" integer NOT NULL,
	"paid" integer NOT NULL,
	"cash" integer NOT NULL,
	"profit_delta" integer DEFAULT 0 NOT NULL,
	"sale_id" text,
	"line_id" text,
	"qty" integer,
	"lines" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"method" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cash_shift" (
	"id" text PRIMARY KEY NOT NULL,
	"shop_id" text NOT NULL,
	"actor_id" text NOT NULL,
	"by" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"opening" integer NOT NULL,
	"counted" integer,
	"closed_at" timestamp,
	"closed_by" text,
	"close_id" text,
	"note" text,
	"totals" jsonb,
	CONSTRAINT "cash_shift_close_id_unique" UNIQUE("close_id")
);
--> statement-breakpoint
CREATE TABLE "supplier" (
	"id" text PRIMARY KEY NOT NULL,
	"shop_id" text NOT NULL,
	"actor_id" text NOT NULL,
	"by" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"name" text NOT NULL,
	"phone" text NOT NULL,
	"address" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "shop_entry" ADD CONSTRAINT "shop_entry_shop_id_shop_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shop"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_entry" ADD CONSTRAINT "shop_entry_supplier_id_supplier_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."supplier"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cash_shift" ADD CONSTRAINT "cash_shift_shop_id_shop_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shop"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier" ADD CONSTRAINT "supplier_shop_id_shop_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shop"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "entry_shop_date_idx" ON "shop_entry" USING btree ("shop_id","created_at");--> statement-breakpoint
CREATE INDEX "entry_bill_idx" ON "shop_entry" USING btree ("shop_id","sale_id");--> statement-breakpoint
CREATE UNIQUE INDEX "entry_invoice_idx" ON "shop_entry" USING btree ("supplier_id","reference") WHERE "shop_entry"."kind" = 'purchase' and "shop_entry"."reference" <> '';--> statement-breakpoint
CREATE UNIQUE INDEX "shift_active_idx" ON "cash_shift" USING btree ("shop_id") WHERE "cash_shift"."closed_at" is null;--> statement-breakpoint
CREATE INDEX "shift_history_idx" ON "cash_shift" USING btree ("shop_id","created_at");--> statement-breakpoint
CREATE INDEX "supplier_shop_idx" ON "supplier" USING btree ("shop_id");