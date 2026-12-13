import { and, asc, eq, gte, gt, ilike, lte, lt, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { bookings } from "../db/schema/bookings.schema.js";
import { events } from "../db/schema/events.schema.js";
import { AppError } from "../utils/app-error.util.js";
import { getPostgresError } from "../utils/postgres-error.util.js";
import type {
  CreateEventInput,
  SearchEventsInput,
  UpdateEventInput,
} from "../validators/event.validator.js";

export const createEvent = async (input: CreateEventInput) => {
  try {
    const [event] = await db.insert(events).values(input).returning();
    return event;
  } catch (error) {
    const databaseError = getPostgresError(error);
    if (databaseError.code === "23505" && databaseError.constraint === "events_event_code_unique") {
      throw new AppError(
        409,
        "EVENT_CODE_ALREADY_EXISTS",
        "An event with this code already exists.",
      );
    }

    throw error;
  }
};

export const listUpcomingEvents = async () =>
  db.select().from(events).where(gt(events.startsAt, new Date())).orderBy(asc(events.startsAt));

const escapeLikePattern = (value: string) => value.replace(/[\\%_]/g, "\\$&");

export const searchEvents = async (filters: SearchEventsInput) => {
  const conditions = [gt(events.startsAt, new Date())];

  if (filters.name) conditions.push(ilike(events.name, `%${escapeLikePattern(filters.name)}%`));
  if (filters.venue) conditions.push(ilike(events.venue, `%${escapeLikePattern(filters.venue)}%`));
  if (filters.category)
    conditions.push(sql`lower(${events.category}) = lower(${filters.category})`);
  if (filters.fromDate) conditions.push(gte(events.startsAt, filters.fromDate));
  if (filters.toDate) {
    conditions.push(
      filters.toDate.exclusive
        ? lt(events.startsAt, filters.toDate.date)
        : lte(events.startsAt, filters.toDate.date),
    );
  }
  if (filters.minPrice) conditions.push(gte(events.ticketPrice, filters.minPrice));
  if (filters.maxPrice) conditions.push(lte(events.ticketPrice, filters.maxPrice));

  return db
    .select()
    .from(events)
    .where(and(...conditions))
    .orderBy(asc(events.startsAt));
};

export const updateEvent = async (id: string, input: UpdateEventInput) => {
  try {
    return await db.transaction(async (transaction) => {
      const [currentEvent] = await transaction
        .select()
        .from(events)
        .where(eq(events.id, id))
        .for("update");
      if (!currentEvent) throw new AppError(404, "EVENT_NOT_FOUND", "The event was not found.");

      const [confirmedBooking] = await transaction
        .select({ id: bookings.id })
        .from(bookings)
        .where(and(eq(bookings.eventId, id), eq(bookings.status, "CONFIRMED")))
        .limit(1);
      const isRescheduled = input.startsAt.getTime() !== currentEvent.startsAt.getTime();
      if (confirmedBooking && isRescheduled && input.startsAt.getTime() <= Date.now()) {
        throw new AppError(
          409,
          "RESCHEDULE_REQUIRES_FUTURE_TIME",
          "An event with confirmed bookings can only be rescheduled to a future time.",
        );
      }

      const [updatedEvent] = await transaction
        .update(events)
        .set({ ...input, updatedAt: new Date() })
        .where(eq(events.id, id))
        .returning();
      return updatedEvent!;
    });
  } catch (error) {
    const databaseError = getPostgresError(error);
    if (databaseError.code === "23505" && databaseError.constraint === "events_event_code_unique") {
      throw new AppError(
        409,
        "EVENT_CODE_ALREADY_EXISTS",
        "An event with this code already exists.",
      );
    }
    throw error;
  }
};

export const deleteEvent = async (id: string) =>
  db.transaction(async (transaction) => {
    const [event] = await transaction
      .select({ id: events.id })
      .from(events)
      .where(eq(events.id, id))
      .for("update");
    if (!event) throw new AppError(404, "EVENT_NOT_FOUND", "The event was not found.");

    const [existingBooking] = await transaction
      .select({ id: bookings.id })
      .from(bookings)
      .where(eq(bookings.eventId, id))
      .limit(1);
    if (existingBooking) {
      throw new AppError(
        409,
        "EVENT_HAS_BOOKINGS",
        "Events with booking history cannot be deleted.",
      );
    }

    try {
      await transaction.delete(events).where(eq(events.id, id));
    } catch (error) {
      const databaseError = getPostgresError(error);
      if (
        databaseError.code === "23503" &&
        databaseError.constraint === "bookings_event_id_events_id_fk"
      ) {
        throw new AppError(
          409,
          "EVENT_HAS_BOOKINGS",
          "Events with booking history cannot be deleted.",
        );
      }
      throw error;
    }
  });

export const addEventSeats = async (id: string, seats: number) => {
  try {
    const [event] = await db
      .update(events)
      .set({ availableSeats: sql`${events.availableSeats} + ${seats}`, updatedAt: new Date() })
      .where(eq(events.id, id))
      .returning();
    if (!event) throw new AppError(404, "EVENT_NOT_FOUND", "The event was not found.");
    return event;
  } catch (error) {
    const databaseError = getPostgresError(error);
    if (databaseError.code === "22003") {
      throw new AppError(
        409,
        "SEAT_LIMIT_EXCEEDED",
        "Adding these seats would exceed the event inventory limit.",
      );
    }
    throw error;
  }
};
