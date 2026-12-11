import { and, asc, gte, gt, ilike, lte, lt, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { events } from "../db/schema/events.schema.js";
import { AppError } from "../utils/app-error.util.js";
import type { CreateEventInput, SearchEventsInput } from "../validators/event.validator.js";

export const createEvent = async (input: CreateEventInput) => {
  try {
    const [event] = await db.insert(events).values(input).returning();
    return event;
  } catch (error) {
    if (
      typeof error === "object" && error !== null && "code" in error && error.code === "23505" &&
      "constraint" in error && error.constraint === "events_event_code_unique"
    ) {
      throw new AppError(409, "EVENT_CODE_ALREADY_EXISTS", "An event with this code already exists.");
    }

    throw error;
  }
};

export const listUpcomingEvents = async () => db.select().from(events)
  .where(gt(events.startsAt, new Date()))
  .orderBy(asc(events.startsAt));

const escapeLikePattern = (value: string) => value.replace(/[\\%_]/g, "\\$&");

export const searchEvents = async (filters: SearchEventsInput) => {
  const conditions = [gt(events.startsAt, new Date())];

  if (filters.name) conditions.push(ilike(events.name, `%${escapeLikePattern(filters.name)}%`));
  if (filters.venue) conditions.push(ilike(events.venue, `%${escapeLikePattern(filters.venue)}%`));
  if (filters.category) conditions.push(sql`lower(${events.category}) = lower(${filters.category})`);
  if (filters.fromDate) conditions.push(gte(events.startsAt, filters.fromDate));
  if (filters.toDate) {
    conditions.push(filters.toDate.exclusive
      ? lt(events.startsAt, filters.toDate.date)
      : lte(events.startsAt, filters.toDate.date));
  }
  if (filters.minPrice) conditions.push(gte(events.ticketPrice, filters.minPrice));
  if (filters.maxPrice) conditions.push(lte(events.ticketPrice, filters.maxPrice));

  return db.select().from(events).where(and(...conditions)).orderBy(asc(events.startsAt));
};
