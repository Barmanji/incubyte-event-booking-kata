import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { db, databasePool } from "../../../src/db/index.js";
import { bookings } from "../../../src/db/schema/bookings.schema.js";
import { events } from "../../../src/db/schema/events.schema.js";
import { users } from "../../../src/db/schema/users.schema.js";
import { hashPassword } from "../../../src/utils/password.util.js";
import { assertBenchmarkDatabase } from "./database-safety.js";
import {
  buildBenchmarkBookingPlan,
  buildBenchmarkEvents,
  buildBenchmarkUsernames,
  getBenchmarkUserName,
  multiplyMoney,
} from "./data.js";

const outputPath = fileURLToPath(new URL("../.runtime/manifest.json", import.meta.url));
const insertBatchSize = 500;

const chunk = <T>(items: T[], size: number): T[][] => {
  const groups: T[][] = [];
  for (let index = 0; index < items.length; index += size)
    groups.push(items.slice(index, index + size));
  return groups;
};

const assertFixtureNamespaceIsEmpty = async (): Promise<void> => {
  const existing = await db.execute(sql`
    select
      (select count(*)::int from users where email like 'loadtest.%@example.test') as user_count,
      (select count(*)::int from events where event_code like 'LOAD-%') as event_count
  `);
  const row = existing.rows[0] as { user_count: number; event_count: number };
  if (row.user_count > 0 || row.event_count > 0) {
    throw new Error(
      "Benchmark fixtures already exist. Run the guarded benchmark reset command before reseeding.",
    );
  }
};

const seed = async (): Promise<void> => {
  await assertBenchmarkDatabase(db);
  await assertFixtureNamespaceIsEmpty();

  const now = new Date();
  const usernames = buildBenchmarkUsernames();
  const eventDefinitions = buildBenchmarkEvents(now);
  const bookingPlan = buildBenchmarkBookingPlan(usernames.length);
  const syntheticPasswordHash = await hashPassword(randomBytes(32).toString("hex"));

  const manifest = await db.transaction(async (transaction) => {
    const userRows = [
      ...usernames.map((email, index) => ({
        email,
        name: getBenchmarkUserName(index),
        passwordHash: syntheticPasswordHash,
        role: "USER" as const,
      })),
      {
        email: "loadtest.admin@example.test",
        name: "Benchmark Administrator",
        passwordHash: syntheticPasswordHash,
        role: "ADMIN" as const,
      },
    ];
    const userIdByEmail = new Map<string, string>();

    for (const rows of chunk(userRows, insertBatchSize)) {
      const inserted = await transaction
        .insert(users)
        .values(rows)
        .returning({ id: users.id, email: users.email });
      for (const user of inserted) userIdByEmail.set(user.email, user.id);
    }

    const eventIdByCode = new Map<string, string>();
    for (const rows of chunk(eventDefinitions, 200)) {
      const inserted = await transaction
        .insert(events)
        .values(rows)
        .returning({ id: events.id, eventCode: events.eventCode });
      for (const event of inserted) eventIdByCode.set(event.eventCode, event.id);
    }

    const userIds = usernames.map((email) => userIdByEmail.get(email)!);
    const eventDefinitionByCode = new Map(
      eventDefinitions.map((event) => [event.eventCode, event]),
    );
    const fixtureBookingIds: Array<{ userIndex: number; bookingId: string; eventCode: string }> =
      [];
    const cancellablePlan = bookingPlan.filter((entry) => entry.cancellable);
    const cancellableRows = cancellablePlan.map((entry) => {
      const email = usernames[entry.userIndex]!;
      const eventDefinition = eventDefinitionByCode.get(entry.eventCode)!;
      return {
        userId: userIdByEmail.get(email)!,
        eventId: eventIdByCode.get(entry.eventCode)!,
        quantity: entry.tickets,
        totalPrice: multiplyMoney(eventDefinition.ticketPrice, entry.tickets),
        status: entry.status,
        fixtureUserIndex: entry.userIndex,
        fixtureEventCode: entry.eventCode,
      };
    });

    for (const rows of chunk(cancellableRows, insertBatchSize)) {
      const inserted = await transaction
        .insert(bookings)
        .values(
          rows.map(({ fixtureUserIndex: _user, fixtureEventCode: _event, ...booking }) => booking),
        )
        .returning({
          id: bookings.id,
          userId: bookings.userId,
          eventId: bookings.eventId,
        });
      const userIndexById = new Map(rows.map((row) => [row.userId, row.fixtureUserIndex]));
      const eventCodeById = new Map(rows.map((row) => [row.eventId, row.fixtureEventCode]));
      for (const booking of inserted)
        fixtureBookingIds.push({
          userIndex: userIndexById.get(booking.userId)!,
          bookingId: booking.id,
          eventCode: eventCodeById.get(booking.eventId)!,
        });
    }

    const historicalRows = bookingPlan
      .filter((entry) => !entry.cancellable)
      .map((entry) => {
        const eventDefinition = eventDefinitionByCode.get(entry.eventCode)!;
        return {
          userId: userIdByEmail.get(usernames[entry.userIndex]!)!,
          eventId: eventIdByCode.get(entry.eventCode)!,
          quantity: entry.tickets,
          totalPrice: multiplyMoney(eventDefinition.ticketPrice, entry.tickets),
          status: entry.status,
          cancelledAt: now,
        };
      });

    for (const rows of chunk(historicalRows, insertBatchSize)) {
      await transaction.insert(bookings).values(rows);
    }

    const adminId = userIdByEmail.get("loadtest.admin@example.test")!;
    return {
      database: "event_booking_bench",
      seededAt: now.toISOString(),
      counts: {
        users: usernames.length,
        admins: 1,
        upcomingEvents: 1_000,
        pastEvents: 100,
        bookings: bookingPlan.length,
      },
      users: usernames.map((email, index) => ({ id: userIds[index], email })),
      admin: { id: adminId, email: "loadtest.admin@example.test" },
      events: {
        highInventory: eventIdByCode.get("LOAD-HIGH-INVENTORY"),
        bookingRace: eventIdByCode.get("LOAD-BOOKING-RACE"),
        mixedInventory: eventIdByCode.get("LOAD-MIXED-INVENTORY"),
        cancellationRace: eventIdByCode.get("LOAD-CANCELLATION-RACE"),
      },
      cancellableBookings: fixtureBookingIds,
      initialInventory: {
        highInventory: 2_000_000_000,
        bookingRace: 100,
        mixedInventory: 10_000,
        cancellationRace: 95,
      },
    };
  });

  await mkdir(dirname(outputPath), { recursive: true, mode: 0o700 });
  await writeFile(outputPath, `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o600 });
  console.info(
    `Seeded ${manifest.counts.users} users, ${manifest.counts.upcomingEvents + manifest.counts.pastEvents} events, and ${manifest.counts.bookings} bookings into the isolated benchmark database.`,
  );
};

try {
  await seed();
} finally {
  await databasePool.end();
}
