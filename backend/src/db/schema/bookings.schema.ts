import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { events } from "./events.schema.js";
import { users } from "./users.schema.js";

export const bookingStatusEnum = pgEnum("booking_status", ["CONFIRMED", "CANCELLED"]);

export const bookings = pgTable(
  "bookings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id),
    quantity: integer("quantity").notNull(),
    totalPrice: numeric("total_price", { precision: 22, scale: 2 }).notNull(),
    status: bookingStatusEnum("status").default("CONFIRMED").notNull(),
    bookedAt: timestamp("booked_at", { withTimezone: true }).defaultNow().notNull(),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  },
  (table) => [
    check("bookings_quantity_positive", sql`${table.quantity} > 0`),
    check("bookings_total_price_non_negative", sql`${table.totalPrice} >= 0`),
    index("bookings_user_id_idx").on(table.userId),
    index("bookings_event_id_idx").on(table.eventId),
  ],
);

export type Booking = typeof bookings.$inferSelect;
export type NewBooking = typeof bookings.$inferInsert;
