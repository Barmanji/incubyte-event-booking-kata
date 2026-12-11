import { asc, gt } from "drizzle-orm";
import { db } from "../db/index.js";
import { events } from "../db/schema/events.schema.js";
import { AppError } from "../utils/app-error.util.js";
import type { CreateEventInput } from "../validators/event.validator.js";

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
