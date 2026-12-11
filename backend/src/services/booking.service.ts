import { and, desc, eq, gte, gt, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { bookings } from "../db/schema/bookings.schema.js";
import { events } from "../db/schema/events.schema.js";
import { AppError } from "../utils/app-error.util.js";

export const listBookingsForUser = async (userId: string) => {
  const results = await db.select({
    id: bookings.id,
    eventId: events.id,
    eventCode: events.eventCode,
    eventName: events.name,
    venue: events.venue,
    startsAt: events.startsAt,
    tickets: bookings.quantity,
    totalPrice: bookings.totalPrice,
    bookedAt: bookings.bookedAt,
    status: bookings.status,
    cancelledAt: bookings.cancelledAt,
  })
    .from(bookings)
    .innerJoin(events, eq(bookings.eventId, events.id))
    .where(eq(bookings.userId, userId))
    .orderBy(desc(bookings.bookedAt));

  const now = Date.now();
  return results.map((booking) => ({
    ...booking,
    canCancel: booking.status === "CONFIRMED" && booking.startsAt.getTime() > now,
  }));
};

export const bookTickets = async (userId: string, eventId: string, tickets: number) => db.transaction(async (transaction) => {
  const [event] = await transaction.update(events)
    .set({
      availableSeats: sql`${events.availableSeats} - ${tickets}`,
      updatedAt: new Date(),
    })
    .where(and(
      eq(events.id, eventId),
      gte(events.availableSeats, tickets),
      gt(events.startsAt, sql`clock_timestamp()`),
    ))
    .returning({ id: events.id, ticketPrice: events.ticketPrice });

  if (!event) {
    const [currentEvent] = await transaction.select({
      startsAt: events.startsAt,
      availableSeats: events.availableSeats,
      currentTime: sql<string>`clock_timestamp()`,
    }).from(events).where(eq(events.id, eventId)).for("update");
    if (!currentEvent) throw new AppError(404, "EVENT_NOT_FOUND", "The event was not found.");

    if (currentEvent.startsAt.getTime() <= new Date(currentEvent.currentTime).getTime()) {
      throw new AppError(409, "EVENT_ALREADY_STARTED", "Tickets cannot be booked after an event has started.");
    }
    throw new AppError(409, "INSUFFICIENT_SEATS", "Not enough seats are available.");
  }

  const [booking] = await transaction.insert(bookings).values({
    userId,
    eventId,
    quantity: tickets,
    totalPrice: sql`${event.ticketPrice}::numeric * ${tickets}::numeric`,
  }).returning();

  return {
    id: booking!.id,
    eventId: booking!.eventId,
    tickets: booking!.quantity,
    totalPrice: booking!.totalPrice,
    status: booking!.status,
    bookedAt: booking!.bookedAt,
    cancelledAt: booking!.cancelledAt,
  };
});
