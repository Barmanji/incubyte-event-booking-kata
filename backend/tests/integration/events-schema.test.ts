import "dotenv/config";
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { createDatabase } from "../../src/db/index.js";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const applicationDatabaseUrl = process.env.DATABASE_URL;

if (!testDatabaseUrl || !applicationDatabaseUrl) {
  throw new Error("TEST_DATABASE_URL and DATABASE_URL are required for database tests.");
}

if (new URL(testDatabaseUrl).pathname === new URL(applicationDatabaseUrl).pathname) {
  throw new Error("Database integration tests require a database separate from DATABASE_URL.");
}

const { pool } = createDatabase(testDatabaseUrl);

afterAll(async () => {
  await pool.end();
});

const insertEvent = (eventCode: string, price = "49.99", seats = 25) =>
  pool.query(
    `INSERT INTO events (event_code, name, venue, category, starts_at, ticket_price, available_seats)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [eventCode, "Test Event", "Test Venue", "conference", new Date(), price, seats],
  );

describe("events table constraints", () => {
  it("generates an ID and timestamps while permitting a zero price", async () => {
    const eventCode = `EVT-${randomUUID()}`;
    let eventCreated = false;

    try {
      const result = await pool.query<{
        id: string;
        ticket_price: string;
        created_at: Date;
        updated_at: Date;
      }>(
        `INSERT INTO events (event_code, name, venue, category, starts_at, ticket_price, available_seats)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, ticket_price, created_at, updated_at`,
        [eventCode, "Free Test Event", "Test Venue", "theatre", new Date(), "0.00", 0],
      );
      eventCreated = true;

      expect(result.rows[0]?.id).toMatch(/^[0-9a-f-]{36}$/i);
      expect(result.rows[0]?.ticket_price).toBe("0.00");
      expect(result.rows[0]?.created_at).toBeInstanceOf(Date);
      expect(result.rows[0]?.updated_at).toBeInstanceOf(Date);
    } finally {
      if (eventCreated) {
        await pool.query("DELETE FROM events WHERE event_code = $1", [eventCode]);
      }
    }
  });

  it("rejects duplicate event codes regardless of letter case", async () => {
    const eventCode = `EVT-${randomUUID()}`;
    let eventCreated = false;

    try {
      await insertEvent(eventCode);
      eventCreated = true;
      await expect(insertEvent(eventCode.toLowerCase())).rejects.toMatchObject({ code: "23505" });
    } finally {
      if (eventCreated) {
        await pool.query("DELETE FROM events WHERE lower(event_code) = lower($1)", [eventCode]);
      }
    }
  });

  it("rejects negative prices and available seats", async () => {
    await expect(insertEvent(`EVT-${randomUUID()}`, "-0.01")).rejects.toMatchObject({
      code: "23514",
    });
    await expect(insertEvent(`EVT-${randomUUID()}`, "49.99", -1)).rejects.toMatchObject({
      code: "23514",
    });
  });
});
