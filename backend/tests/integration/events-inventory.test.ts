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
  throw new Error("TEST_DATABASE_URL and DATABASE_URL are required for inventory tests.");
}
if (new URL(testDatabaseUrl).pathname === new URL(applicationDatabaseUrl).pathname) {
  throw new Error("Inventory tests require a database separate from DATABASE_URL.");
}

const { pool } = createDatabase(testDatabaseUrl);
const suffix = randomUUID();
const adminEmail = `inventory-admin-${suffix}@example.test`;
const adminPassword = "inventory-admin-password-123";
const userEmail = `inventory-user-${suffix}@example.test`;
const userPassword = "inventory-user-password-123";
const eventCodes: string[] = [];
let adminId: string;
let userId: string;
let adminAccessToken: string;
let userAccessToken: string;

const createEvent = async (seats = 5) => {
  const eventCode = `INVENTORY-${randomUUID()}`.toUpperCase();
  eventCodes.push(eventCode);
  const response = await request(app)
    .post("/api/v1/events")
    .set("Authorization", `Bearer ${adminAccessToken}`)
    .send({
      eventCode,
      name: "Inventory Test Event",
      venue: "Ghaziabad",
      category: `inventory-${suffix}`,
      startsAt: new Date(Date.now() + 86_400_000).toISOString(),
      ticketPrice: "0.00",
      availableSeats: seats,
    });
  if (response.status !== 201)
    throw new Error(`Inventory fixture creation failed with status ${response.status}.`);
  return response.body.event as { id: string; availableSeats: number };
};

beforeAll(async () => {
  await seedAdministrator({ name: "Inventory Admin", email: adminEmail, password: adminPassword });
  const admin = await pool.query<{ id: string }>("SELECT id FROM users WHERE email = $1", [
    adminEmail,
  ]);
  adminId = admin.rows[0]!.id;
  const adminLogin = await request(app)
    .post("/api/v1/auth/login")
    .set("Origin", frontendOrigin)
    .send({ email: adminEmail, password: adminPassword });
  adminAccessToken = adminLogin.body.accessToken;
  const registration = await request(app)
    .post("/api/v1/auth/register")
    .send({ name: "Inventory User", email: userEmail, password: userPassword });
  userId = registration.body.user.id;
  const userLogin = await request(app)
    .post("/api/v1/auth/login")
    .set("Origin", frontendOrigin)
    .send({ email: userEmail, password: userPassword });
  userAccessToken = userLogin.body.accessToken;
});

afterAll(async () => {
  if (eventCodes.length) {
    await pool.query(
      "DELETE FROM bookings WHERE event_id IN (SELECT id FROM events WHERE event_code = ANY($1::varchar[]))",
      [eventCodes],
    );
    await pool.query("DELETE FROM events WHERE event_code = ANY($1::varchar[])", [eventCodes]);
  }
  if (userId) await pool.query("DELETE FROM users WHERE id = $1", [userId]);
  if (adminId) await pool.query("DELETE FROM users WHERE id = $1", [adminId]);
  await pool.end();
});

describe("POST /api/v1/events/:id/add-seats", () => {
  it("allows admins to increment inventory and rejects ordinary users", async () => {
    const event = await createEvent(5);
    const added = await request(app)
      .post(`/api/v1/events/${event.id}/add-seats`)
      .set("Authorization", `Bearer ${adminAccessToken}`)
      .send({ seats: 7 });
    expect(added.status).toBe(200);
    expect(added.body.event.availableSeats).toBe(12);

    const forbidden = await request(app)
      .post(`/api/v1/events/${event.id}/add-seats`)
      .set("Authorization", `Bearer ${userAccessToken}`)
      .send({ seats: 1 });
    expect(forbidden.status).toBe(403);
    const seats = await pool.query<{ available_seats: number }>(
      "SELECT available_seats FROM events WHERE id = $1",
      [event.id],
    );
    expect(seats.rows[0]!.available_seats).toBe(12);
  });

  it("rejects invalid seat counts without changing inventory", async () => {
    const event = await createEvent(5);
    for (const seats of [0, -1, 1.5, "2", undefined]) {
      const body = seats === undefined ? {} : { seats };
      const result = await request(app)
        .post(`/api/v1/events/${event.id}/add-seats`)
        .set("Authorization", `Bearer ${adminAccessToken}`)
        .send(body);
      expect(result.status).toBe(400);
    }
    const current = await pool.query<{ available_seats: number }>(
      "SELECT available_seats FROM events WHERE id = $1",
      [event.id],
    );
    expect(current.rows[0]!.available_seats).toBe(5);
  });

  it("returns not found for missing events and rejects inventory integer overflow", async () => {
    const missing = await request(app)
      .post(`/api/v1/events/${randomUUID()}/add-seats`)
      .set("Authorization", `Bearer ${adminAccessToken}`)
      .send({ seats: 1 });
    expect(missing.status).toBe(404);

    const event = await createEvent(2_147_483_647);
    const overflow = await request(app)
      .post(`/api/v1/events/${event.id}/add-seats`)
      .set("Authorization", `Bearer ${adminAccessToken}`)
      .send({ seats: 1 });
    expect(overflow.status).toBe(409);
    expect(overflow.body.error.code).toBe("SEAT_LIMIT_EXCEEDED");
    const current = await pool.query<{ available_seats: number }>(
      "SELECT available_seats FROM events WHERE id = $1",
      [event.id],
    );
    expect(current.rows[0]!.available_seats).toBe(2_147_483_647);
  });

  it("preserves every increment when additions arrive concurrently", async () => {
    const event = await createEvent(0);
    const results = await Promise.all(
      [1, 2, 3].map(() =>
        request(app)
          .post(`/api/v1/events/${event.id}/add-seats`)
          .set("Authorization", `Bearer ${adminAccessToken}`)
          .send({ seats: 4 }),
      ),
    );
    expect(results.map((result) => result.status)).toEqual([200, 200, 200]);
    const current = await pool.query<{ available_seats: number }>(
      "SELECT available_seats FROM events WHERE id = $1",
      [event.id],
    );
    expect(current.rows[0]!.available_seats).toBe(12);
  });
});
