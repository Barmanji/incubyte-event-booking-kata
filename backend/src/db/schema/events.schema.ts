import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  numeric,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const events = pgTable(
  "events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventCode: varchar("event_code").notNull(),
    name: varchar("name").notNull(),
    venue: varchar("venue").notNull(),
    category: varchar("category").notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    ticketPrice: numeric("ticket_price", { precision: 12, scale: 2 }).notNull(),
    availableSeats: integer("available_seats").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("events_event_code_unique").on(sql`lower(${table.eventCode})`),
    index("events_starts_at_idx").on(table.startsAt),
    index("events_category_idx").on(table.category),
    index("events_ticket_price_idx").on(table.ticketPrice),
    check("events_ticket_price_non_negative", sql`${table.ticketPrice} >= 0`),
    check("events_available_seats_non_negative", sql`${table.availableSeats} >= 0`),
  ],
);

export type Event = typeof events.$inferSelect;
export type NewEvent = typeof events.$inferInsert;
