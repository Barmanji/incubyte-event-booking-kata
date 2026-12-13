import "dotenv/config";
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../src/app.js";
import { createDatabase } from "../../src/db/index.js";
import { seedAdministrator } from "../../src/seeds/admin.seed.js";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const applicationDatabaseUrl = process.env.DATABASE_URL;
const frontendOrigin = process.env.FRONTEND_ORIGIN ?? "http://localhost:5173";

if (!testDatabaseUrl || !applicationDatabaseUrl) {
  throw new Error("TEST_DATABASE_URL and DATABASE_URL are required for event integration tests.");
}

if (new URL(testDatabaseUrl).pathname === new URL(applicationDatabaseUrl).pathname) {
  throw new Error("Event integration tests require a database separate from DATABASE_URL.");
}

const { pool } = createDatabase(testDatabaseUrl);
const adminEmail = `events-admin-${randomUUID()}@example.test`;
const adminPassword = "events-admin-password-123";
let adminId: string;
let adminAccessToken: string;
const eventCodes: string[] = [];

afterAll(async () => {
  if (eventCodes.length > 0) {
    await pool.query("DELETE FROM events WHERE event_code = ANY($1::varchar[])", [eventCodes]);
  }
  if (adminId) await pool.query("DELETE FROM users WHERE id = $1", [adminId]);
  await pool.end();
});

describe("event creation and upcoming listing", () => {
  it("allows admins to create events and rejects unauthenticated and standard users", async () => {
    await seedAdministrator({ name: "Event Admin", email: adminEmail, password: adminPassword });
    const adminRow = await pool.query<{ id: string }>("SELECT id FROM users WHERE email = $1", [
      adminEmail,
    ]);
    adminId = adminRow.rows[0]!.id;

    const login = await request(app)
      .post("/api/v1/auth/login")
      .set("Origin", frontendOrigin)
      .send({ email: adminEmail, password: adminPassword });
    expect(login.status).toBe(200);
    adminAccessToken = login.body.accessToken;

    const eventCode = `SUMMER-${randomUUID()}`.toUpperCase();
    eventCodes.push(eventCode);
    const eventInput = {
      eventCode: eventCode.toLowerCase(),
      name: "  Summer Conference  ",
      venue: "New Delhi",
      category: "conference",
      startsAt: "2027-03-15T10:00:00+05:30",
      ticketPrice: "499.00",
      availableSeats: 100,
    };

    const unauthenticated = await request(app).post("/api/v1/events").send(eventInput);
    expect(unauthenticated.status).toBe(401);

    const created = await request(app)
      .post("/api/v1/events")
      .set("Authorization", `Bearer ${adminAccessToken}`)
      .send(eventInput);
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      event: {
        id: expect.any(String),
        eventCode,
        name: "Summer Conference",
        venue: "New Delhi",
        category: "conference",
        ticketPrice: "499.00",
        availableSeats: 100,
      },
    });

    const userEmail = `events-user-${randomUUID()}@example.test`;
    const userPassword = "events-user-password-123";
    try {
      await request(app)
        .post("/api/v1/auth/register")
        .send({ name: "Event User", email: userEmail, password: userPassword });
      const userLogin = await request(app)
        .post("/api/v1/auth/login")
        .set("Origin", frontendOrigin)
        .send({ email: userEmail, password: userPassword });
      const forbidden = await request(app)
        .post("/api/v1/events")
        .set("Authorization", `Bearer ${userLogin.body.accessToken}`)
        .send(eventInput);
      expect(forbidden.status).toBe(403);
    } finally {
      await pool.query("DELETE FROM users WHERE email = $1", [userEmail]);
    }
  });

  it("lists only future events in start-time order, including sold-out events", async () => {
    const now = Date.now();
    const pastCode = `PAST-${randomUUID()}`.toUpperCase();
    const laterCode = `LATER-${randomUUID()}`.toUpperCase();
    const soonerCode = `SOONER-${randomUUID()}`.toUpperCase();
    eventCodes.push(pastCode, laterCode, soonerCode);

    const makeEvent = async (eventCode: string, startsAt: Date, availableSeats: number) => {
      const response = await request(app)
        .post("/api/v1/events")
        .set("Authorization", `Bearer ${adminAccessToken}`)
        .send({
          eventCode,
          name: eventCode,
          venue: "Ghaziabad",
          category: "conference",
          startsAt: startsAt.toISOString(),
          ticketPrice: "0.00",
          availableSeats,
        });
      expect(response.status).toBe(201);
    };

    await makeEvent(pastCode, new Date(now - 60_000), 10);
    await makeEvent(laterCode, new Date(now + 86_400_000), 10);
    await makeEvent(soonerCode, new Date(now + 3_600_000), 0);

    const listed = await request(app)
      .get("/api/v1/events")
      .set("Authorization", `Bearer ${adminAccessToken}`);
    expect(listed.status).toBe(200);
    const codes = listed.body.events.map((event: { eventCode: string }) => event.eventCode);
    expect(codes).toContain(soonerCode);
    expect(codes).toContain(laterCode);
    expect(codes).not.toContain(pastCode);
    expect(codes.indexOf(soonerCode)).toBeLessThan(codes.indexOf(laterCode));
    expect(
      listed.body.events.find((event: { eventCode: string }) => event.eventCode === soonerCode)
        .availableSeats,
    ).toBe(0);
  });
});
