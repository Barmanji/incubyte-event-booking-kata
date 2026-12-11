import { environment } from "../config/env.config.js";
import { db, databasePool } from "../db/index.js";
import { events, type NewEvent } from "../db/schema/events.schema.js";
import { AppError } from "../utils/app-error.util.js";

const createDemoEvents = (now: Date): NewEvent[] => {
  const startsAtInDays = (days: number): Date => new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

  return [
    {
      eventCode: "DEMO-CONCERT-001",
      name: "The Evening Sessions",
      venue: "Riverside Amphitheatre",
      category: "concert",
      startsAt: startsAtInDays(7),
      ticketPrice: "799.00",
      availableSeats: 120,
    },
    {
      eventCode: "DEMO-CONFERENCE-001",
      name: "Craft and Code Conference",
      venue: "Civic Convention Centre",
      category: "conference",
      startsAt: startsAtInDays(14),
      ticketPrice: "0.00",
      availableSeats: 80,
    },
    {
      eventCode: "DEMO-SPORTS-001",
      name: "City Championship Final",
      venue: "Central Sports Ground",
      category: "sports",
      startsAt: startsAtInDays(21),
      ticketPrice: "450.00",
      availableSeats: 0,
    },
    {
      eventCode: "DEMO-THEATRE-001",
      name: "A Night at the Playhouse",
      venue: "Old Town Theatre",
      category: "theatre",
      startsAt: startsAtInDays(28),
      ticketPrice: "550.00",
      availableSeats: 60,
    },
  ];
};

export const seedDemoEvents = async (): Promise<{ created: number; skipped: number }> => {
  if (environment.NODE_ENV === "production") {
    throw new AppError(403, "DEMO_SEED_DISABLED", "Demo events cannot be seeded in production.");
  }

  const demoEvents = createDemoEvents(new Date());
  const inserted = await db.insert(events).values(demoEvents).onConflictDoNothing().returning({ id: events.id });

  return { created: inserted.length, skipped: demoEvents.length - inserted.length };
};

const runSeed = async (): Promise<void> => {
  const result = await seedDemoEvents();
  console.info(`Demo event seed complete: ${result.created} created, ${result.skipped} already present.`);
};

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    await runSeed();
  } catch (error) {
    console.error(error instanceof AppError ? `${error.code}: ${error.message}` : "Demo event seed failed.");
    process.exitCode = 1;
  } finally {
    await databasePool.end();
  }
}
