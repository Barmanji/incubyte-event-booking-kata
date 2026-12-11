CREATE TABLE "events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_code" varchar NOT NULL,
	"name" varchar NOT NULL,
	"venue" varchar NOT NULL,
	"category" varchar NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ticket_price" numeric(12, 2) NOT NULL,
	"available_seats" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "events_ticket_price_non_negative" CHECK ("events"."ticket_price" >= 0),
	CONSTRAINT "events_available_seats_non_negative" CHECK ("events"."available_seats" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX "events_event_code_unique" ON "events" USING btree (lower("event_code"));--> statement-breakpoint
CREATE INDEX "events_starts_at_idx" ON "events" USING btree ("starts_at");--> statement-breakpoint
CREATE INDEX "events_category_idx" ON "events" USING btree ("category");--> statement-breakpoint
CREATE INDEX "events_ticket_price_idx" ON "events" USING btree ("ticket_price");