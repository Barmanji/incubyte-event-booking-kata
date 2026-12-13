import "dotenv/config";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../src/app.js";
import { createDatabase } from "../../src/db/index.js";
import { seedAdministrator } from "../../src/seeds/admin.seed.js";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const applicationDatabaseUrl = process.env.DATABASE_URL;
const frontendOrigin = process.env.FRONTEND_ORIGIN ?? "http://localhost:5173";

if (!testDatabaseUrl || !applicationDatabaseUrl) {
  throw new Error("TEST_DATABASE_URL and DATABASE_URL are required for event search tests.");
}

if (new URL(testDatabaseUrl).pathname === new URL(applicationDatabaseUrl).pathname) {
  throw new Error("Event search tests require a database separate from DATABASE_URL.");
}

const { pool } = createDatabase(testDatabaseUrl);
const adminEmail = `search-admin-${randomUUID()}@example.test`;
const adminPassword = "search-admin-password-123";
const eventCodes = ["TECH-SUMMIT", "TECH-WORKSHOP", "LIVE-MUSIC"].map((code) =>
  `${code}-${randomUUID()}`.toUpperCase(),
);
const conferenceCategory = `conference-${randomUUID()}`;
let adminId: string;
let accessToken: string;

beforeAll(async () => {
  await seedAdministrator({ name: "Search Admin", email: adminEmail, password: adminPassword });
  const { rows } = await pool.query<{ id: string }>("SELECT id FROM users WHERE email = $1", [
    adminEmail,
  ]);
  adminId = rows[0]!.id;

  const login = await request(app)
    .post("/api/v1/auth/login")
    .set("Origin", frontendOrigin)
    .send({ email: adminEmail, password: adminPassword });
  accessToken = login.body.accessToken;

  const fixtures = [
    {
      code: eventCodes[0]!,
      name: "Technology Summit",
      venue: "Central Hall",
      category: conferenceCategory,
      startsAt: "2027-03-15T10:00:00+05:30",
      price: "499.00",
    },
    {
      code: eventCodes[1]!,
      name: "Tech Skills Workshop",
      venue: "Central Hall",
      category: conferenceCategory,
      startsAt: "2027-03-20T10:00:00+05:30",
      price: "250.50",
    },
    {
      code: eventCodes[2]!,
      name: "Live Music Night",
      venue: "Grand Arena",
      category: "concert",
      startsAt: "2027-04-15T20:00:00+05:30",
      price: "900.00",
    },
  ];

  for (const event of fixtures) {
    const created = await request(app)
      .post("/api/v1/events")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        eventCode: event.code,
        name: event.name,
        venue: event.venue,
        category: event.category,
        startsAt: event.startsAt,
        ticketPrice: event.price,
        availableSeats: 25,
      });
    if (created.status !== 201)
      throw new Error(`Event search fixture creation failed with status ${created.status}.`);
  }
});

afterAll(async () => {
  await pool.query("DELETE FROM events WHERE event_code = ANY($1::varchar[])", [eventCodes]);
  if (adminId) await pool.query("DELETE FROM users WHERE id = $1", [adminId]);
  await pool.end();
});

describe("GET /api/v1/events/search", () => {
  it("matches name, venue, and category without case sensitivity", async () => {
    const name = await request(app)
      .get("/api/v1/events/search")
      .query({ name: "TECHNOLOGY" })
      .set("Authorization", `Bearer ${accessToken}`);
    expect(name.status).toBe(200);
    expect(name.body.events.map((event: { eventCode: string }) => event.eventCode)).toEqual([
      eventCodes[0],
    ]);

    const venue = await request(app)
      .get("/api/v1/events/search")
      .query({ venue: "arena" })
      .set("Authorization", `Bearer ${accessToken}`);
    expect(venue.body.events.map((event: { eventCode: string }) => event.eventCode)).toEqual([
      eventCodes[2],
    ]);

    const category = await request(app)
      .get("/api/v1/events/search")
      .query({ category: conferenceCategory.toUpperCase() })
      .set("Authorization", `Bearer ${accessToken}`);
    expect(category.body.events.map((event: { eventCode: string }) => event.eventCode)).toEqual(
      eventCodes.slice(0, 2),
    );
  });

  it("combines date and price filters and returns an empty array for no matches", async () => {
    const filtered = await request(app)
      .get("/api/v1/events/search")
      .query({
        fromDate: "2027-03-15",
        toDate: "2027-03-20",
        minPrice: "200.00",
        maxPrice: "300.00",
      })
      .set("Authorization", `Bearer ${accessToken}`);
    expect(filtered.status).toBe(200);
    expect(filtered.body.events.map((event: { eventCode: string }) => event.eventCode)).toEqual([
      eventCodes[1],
    ]);

    const noMatch = await request(app)
      .get("/api/v1/events/search")
      .query({ name: "does-not-exist" })
      .set("Authorization", `Bearer ${accessToken}`);
    expect(noMatch.status).toBe(200);
    expect(noMatch.body.events).toEqual([]);
  });

  it("rejects malformed filters and reversed date or price ranges", async () => {
    const reversedDates = await request(app)
      .get("/api/v1/events/search")
      .query({
        fromDate: "2027-03-21",
        toDate: "2027-03-20",
      })
      .set("Authorization", `Bearer ${accessToken}`);
    expect(reversedDates.status).toBe(400);
    expect(reversedDates.body.error.code).toBe("VALIDATION_ERROR");

    const reversedPrices = await request(app)
      .get("/api/v1/events/search")
      .query({ minPrice: "500", maxPrice: "100" })
      .set("Authorization", `Bearer ${accessToken}`);
    expect(reversedPrices.status).toBe(400);

    const malformed = await request(app)
      .get("/api/v1/events/search")
      .query({ minPrice: "-1" })
      .set("Authorization", `Bearer ${accessToken}`);
    expect(malformed.status).toBe(400);
  });

  it("accepts an equal inclusive date-time range", async () => {
    const instant = "2027-03-20T10:00:00+05:30";
    const response = await request(app)
      .get("/api/v1/events/search")
      .query({
        fromDate: instant,
        toDate: instant,
      })
      .set("Authorization", `Bearer ${accessToken}`);

    expect(response.status).toBe(200);
    expect(response.body.events).toEqual(expect.any(Array));
  });
});
