import "dotenv/config";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../src/app.js";
import { createDatabase } from "../../src/db/index.js";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const applicationDatabaseUrl = process.env.DATABASE_URL;
const frontendOrigin = process.env.FRONTEND_ORIGIN ?? "http://localhost:5173";

if (!testDatabaseUrl || !applicationDatabaseUrl) {
  throw new Error("TEST_DATABASE_URL and DATABASE_URL are required for booking history tests.");
}
if (new URL(testDatabaseUrl).pathname === new URL(applicationDatabaseUrl).pathname) {
  throw new Error("Booking history tests require a database separate from DATABASE_URL.");
}

const { pool } = createDatabase(testDatabaseUrl);
const suffix = randomUUID();
const ownerEmail = `history-owner-${suffix}@example.test`;
const otherEmail = `history-other-${suffix}@example.test`;
const noBookingsEmail = `history-empty-${suffix}@example.test`;
const password = "history-user-password-123";
const eventCodes = [`HISTORY-A-${suffix}`, `HISTORY-B-${suffix}`].map((code) => code.toUpperCase());
const userIds: string[] = [];
const tokens = new Map<string, string>();
let eventIds: string[] = [];

const registerAndLogin = async (email: string, name: string) => {
  const registration = await request(app)
    .post("/api/v1/auth/register")
    .send({ name, email, password });
  if (registration.status !== 201)
    throw new Error(`Booking history user setup failed with status ${registration.status}.`);
  userIds.push(registration.body.user.id);
  const login = await request(app)
    .post("/api/v1/auth/login")
    .set("Origin", frontendOrigin)
    .send({ email, password });
  tokens.set(email, login.body.accessToken as string);
};

beforeAll(async () => {
  await registerAndLogin(ownerEmail, "History Owner");
  await registerAndLogin(otherEmail, "Other User");
  await registerAndLogin(noBookingsEmail, "Empty User");

  for (const [index, eventCode] of eventCodes.entries()) {
    const event = await pool.query<{ id: string }>(
      "INSERT INTO events (event_code, name, venue, category, starts_at, ticket_price, available_seats) VALUES ($1,$2,$3,$4,$5,'15.00',10) RETURNING id",
      [
        eventCode,
        index === 0 ? "History Summit" : "History Workshop",
        "Ghaziabad",
        "conference",
        new Date(Date.now() + 86_400_000),
      ],
    );
    eventIds.push(event.rows[0]!.id);
  }

  const firstBooking = await pool.query<{ id: string }>(
    "INSERT INTO bookings (user_id,event_id,quantity,total_price,status,booked_at) VALUES ($1,$2,2,'30.00','CONFIRMED',now()) RETURNING id",
    [userIds[0], eventIds[0]],
  );
  await pool.query(
    "INSERT INTO bookings (user_id,event_id,quantity,total_price,status,booked_at,cancelled_at) VALUES ($1,$2,1,'15.00','CANCELLED',now()-interval '1 day',now()-interval '12 hours')",
    [userIds[0], eventIds[1]],
  );
  await pool.query(
    "INSERT INTO bookings (user_id,event_id,quantity,total_price,status,booked_at) VALUES ($1,$2,1,'15.00','CONFIRMED',now())",
    [userIds[1], eventIds[0]],
  );
  expect(firstBooking.rows[0]!.id).toBeTruthy();
});

afterAll(async () => {
  if (eventIds.length) {
    await pool.query("DELETE FROM bookings WHERE event_id = ANY($1::uuid[])", [eventIds]);
    await pool.query("DELETE FROM events WHERE id = ANY($1::uuid[])", [eventIds]);
  }
  if (userIds.length) await pool.query("DELETE FROM users WHERE id = ANY($1::uuid[])", [userIds]);
  await pool.end();
});

describe("GET /api/v1/bookings/me", () => {
  it("returns only the authenticated user's confirmed and cancelled history in descending order", async () => {
    const history = await request(app)
      .get("/api/v1/bookings/me")
      .set("Authorization", `Bearer ${tokens.get(ownerEmail)}`);
    expect(history.status).toBe(200);
    expect(history.body.bookings).toHaveLength(2);
    expect(history.body.bookings[0]).toMatchObject({
      eventId: eventIds[0],
      eventCode: eventCodes[0],
      eventName: "History Summit",
      venue: "Ghaziabad",
      tickets: 2,
      totalPrice: "30.00",
      status: "CONFIRMED",
      canCancel: true,
    });
    expect(history.body.bookings[1]).toMatchObject({
      eventId: eventIds[1],
      eventName: "History Workshop",
      tickets: 1,
      totalPrice: "15.00",
      status: "CANCELLED",
      canCancel: false,
      cancelledAt: expect.any(String),
    });
    expect(new Date(history.body.bookings[0].bookedAt).getTime()).toBeGreaterThan(
      new Date(history.body.bookings[1].bookedAt).getTime(),
    );
  });

  it("does not expose another user's bookings and returns an empty list when there is no history", async () => {
    const otherHistory = await request(app)
      .get("/api/v1/bookings/me")
      .set("Authorization", `Bearer ${tokens.get(otherEmail)}`);
    expect(otherHistory.status).toBe(200);
    expect(otherHistory.body.bookings).toHaveLength(1);
    expect(otherHistory.body.bookings[0].eventId).toBe(eventIds[0]);

    const emptyHistory = await request(app)
      .get("/api/v1/bookings/me")
      .set("Authorization", `Bearer ${tokens.get(noBookingsEmail)}`);
    expect(emptyHistory.status).toBe(200);
    expect(emptyHistory.body.bookings).toEqual([]);
  });

  it("requires authentication", async () => {
    const unauthenticated = await request(app).get("/api/v1/bookings/me");
    expect(unauthenticated.status).toBe(401);
  });
});
