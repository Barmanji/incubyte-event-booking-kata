import { and, desc, eq, gte, gt, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { bookings } from "../db/schema/bookings.schema.js";
import { events } from "../db/schema/events.schema.js";
import { AppError } from "../utils/app-error.util.js";

export const listBookingsForUser = async (userId: string) => {
  const results = await db
    .select({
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

export const cancelBooking = async (userId: string, bookingId: string) =>
  db.transaction(async (transaction) => {
    const [bookingReference] = await transaction
      .select({ eventId: bookings.eventId })
      .from(bookings)
      .where(eq(bookings.id, bookingId))
      .limit(1);
    if (!bookingReference)
      throw new AppError(404, "BOOKING_NOT_FOUND", "The booking was not found.");

    const [event] = await transaction
      .select({ id: events.id, startsAt: events.startsAt })
      .from(events)
      .where(eq(events.id, bookingReference.eventId))
      .for("update");
    if (!event) throw new AppError(404, "BOOKING_NOT_FOUND", "The booking was not found.");

    const [booking] = await transaction
      .select()
      .from(bookings)
      .where(eq(bookings.id, bookingId))
      .for("update");
    if (!booking || booking.userId !== userId) {
      throw new AppError(404, "BOOKING_NOT_FOUND", "The booking was not found.");
    }
    if (booking.status !== "CONFIRMED") {
      throw new AppError(
        409,
        "BOOKING_ALREADY_CANCELLED",
        "This booking has already been cancelled.",
      );
    }

    const [time] = await transaction
      .select({ currentTime: sql<string>`clock_timestamp()` })
      .from(events)
      .where(eq(events.id, event.id));
    if (event.startsAt.getTime() <= new Date(time!.currentTime).getTime()) {
      throw new AppError(
        409,
        "EVENT_ALREADY_STARTED",
        "A booking can only be cancelled before the event starts.",
      );
    }

    const [cancelledBooking] = await transaction
      .update(bookings)
      .set({ status: "CANCELLED", cancelledAt: sql`clock_timestamp()` })
      .where(
        and(
          eq(bookings.id, bookingId),
          eq(bookings.userId, userId),
          eq(bookings.status, "CONFIRMED"),
        ),
      )
      .returning();
    if (!cancelledBooking) {
      throw new AppError(
        409,
        "BOOKING_ALREADY_CANCELLED",
        "This booking has already been cancelled.",
      );
    }

    await transaction
      .update(events)
      .set({
        availableSeats: sql`${events.availableSeats} + ${booking.quantity}`,
        updatedAt: sql`clock_timestamp()`,
      })
      .where(eq(events.id, booking.eventId));

    return {
      id: cancelledBooking.id,
      eventId: cancelledBooking.eventId,
      tickets: cancelledBooking.quantity,
      totalPrice: cancelledBooking.totalPrice,
      status: cancelledBooking.status,
      bookedAt: cancelledBooking.bookedAt,
      cancelledAt: cancelledBooking.cancelledAt,
    };
  });

export const bookTickets = async (userId: string, eventId: string, tickets: number) =>
  db.transaction(async (transaction) => {
    const [event] = await transaction
      .update(events)
      .set({
        availableSeats: sql`${events.availableSeats} - ${tickets}`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(events.id, eventId),
          gte(events.availableSeats, tickets),
          gt(events.startsAt, sql`clock_timestamp()`),
        ),
      )
      .returning({ id: events.id, ticketPrice: events.ticketPrice });

    if (!event) {
      const [currentEvent] = await transaction
        .select({
          startsAt: events.startsAt,
          availableSeats: events.availableSeats,
          currentTime: sql<string>`clock_timestamp()`,
        })
        .from(events)
        .where(eq(events.id, eventId))
        .for("update");
      if (!currentEvent) throw new AppError(404, "EVENT_NOT_FOUND", "The event was not found.");

      if (currentEvent.startsAt.getTime() <= new Date(currentEvent.currentTime).getTime()) {
        throw new AppError(
          409,
          "EVENT_ALREADY_STARTED",
          "Tickets cannot be booked after an event has started.",
        );
      }
      throw new AppError(409, "INSUFFICIENT_SEATS", "Not enough seats are available.");
    }

    const [ticketTotal] = await transaction
      .select({ confirmedTickets: sql<number>`coalesce(sum(${bookings.quantity}), 0)::int` })
      .from(bookings)
      .where(
        and(
          eq(bookings.userId, userId),
          eq(bookings.eventId, eventId),
          eq(bookings.status, "CONFIRMED"),
        ),
      );
    if (ticketTotal!.confirmedTickets + tickets > 5) {
      throw new AppError(
        409,
        "USER_TICKET_LIMIT_REACHED",
        "You can book up to 5 tickets for this event.",
      );
    }

    const [booking] = await transaction
      .insert(bookings)
      .values({
        userId,
        eventId,
        quantity: tickets,
        totalPrice: sql`${event.ticketPrice}::numeric * ${tickets}::numeric`,
      })
      .returning();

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
