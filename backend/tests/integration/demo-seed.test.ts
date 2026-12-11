import "dotenv/config";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDatabase } from "../../src/db/index.js";
import { seedDemoEvents } from "../../src/seeds/demo-events.seed.js";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const applicationDatabaseUrl = process.env.DATABASE_URL;

if (!testDatabaseUrl || !applicationDatabaseUrl) {
  throw new Error("TEST_DATABASE_URL and DATABASE_URL are required for demo seed integration tests.");
}

if (new URL(testDatabaseUrl).pathname === new URL(applicationDatabaseUrl).pathname) {
  throw new Error("Demo seed integration tests require a database separate from DATABASE_URL.");
}

const { pool } = createDatabase(testDatabaseUrl);
const demoCodes = ["DEMO-CONCERT-001", "DEMO-CONFERENCE-001", "DEMO-SPORTS-001", "DEMO-THEATRE-001"];

beforeEach(async () => {
  await pool.query("DELETE FROM events WHERE event_code = ANY($1::varchar[])", [demoCodes]);
});

afterAll(async () => {
  await pool.query("DELETE FROM events WHERE event_code = ANY($1::varchar[])", [demoCodes]);
  await pool.end();
});

describe("demo event seed", () => {
  it("inserts four upcoming, useful demo events", async () => {
    const result = await seedDemoEvents();
    const seeded = await pool.query<{ event_code: string; category: string; ticket_price: string; available_seats: number; starts_at: Date }>(
      "SELECT event_code, category, ticket_price, available_seats, starts_at FROM events WHERE event_code = ANY($1::varchar[]) ORDER BY event_code",
      [demoCodes],
    );

    expect(result).toEqual({ created: 4, skipped: 0 });
    expect(seeded.rows).toHaveLength(4);
    expect(seeded.rows.every((event) => event.starts_at > new Date())).toBe(true);
    expect(seeded.rows.map((event) => event.category)).toEqual(["concert", "conference", "sports", "theatre"]);
    expect(seeded.rows.some((event) => event.ticket_price === "0.00")).toBe(true);
    expect(seeded.rows.some((event) => event.available_seats === 0)).toBe(true);
  });

  it("skips existing demo codes without overwriting event data", async () => {
    await seedDemoEvents();
    await pool.query("UPDATE events SET name = 'Locally edited demo', available_seats = 3 WHERE event_code = $1", [demoCodes[0]]);

    const result = await seedDemoEvents();
    const saved = await pool.query<{ name: string; available_seats: number }>(
      "SELECT name, available_seats FROM events WHERE event_code = $1",
      [demoCodes[0]],
    );

    expect(result).toEqual({ created: 0, skipped: 4 });
    expect(saved.rows[0]).toEqual({ name: "Locally edited demo", available_seats: 3 });
  });
});
