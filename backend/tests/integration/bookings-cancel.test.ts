import "dotenv/config";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../src/app.js";
import { createDatabase } from "../../src/db/index.js";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const applicationDatabaseUrl = process.env.DATABASE_URL;
const frontendOrigin = process.env.FRONTEND_ORIGIN ?? "http://localhost:5173";
if (!testDatabaseUrl || !applicationDatabaseUrl)
  throw new Error("Database URLs are required for cancellation tests.");
if (new URL(testDatabaseUrl).pathname === new URL(applicationDatabaseUrl).pathname)
  throw new Error("Cancellation tests require an isolated database.");

const { pool } = createDatabase(testDatabaseUrl);
const suffix = randomUUID();
const password = "booking-cancel-password-123";
const users = [
  { email: `cancel-owner-${suffix}@example.test`, name: "Booking Owner" },
  { email: `cancel-other-${suffix}@example.test`, name: "Other User" },
  { email: `cancel-admin-${suffix}@example.test`, name: "Administrator" },
];
const userIds: string[] = [];
const tokens = new Map<string, string>();
const events: { id: string; code: string; seats: number }[] = [];
const bookingIds: string[] = [];

const registerAndLogin = async (user: (typeof users)[number]) => {
  const registered = await request(app)
    .post("/api/v1/auth/register")
    .send({ ...user, password });
  if (registered.status !== 201)
    throw new Error(`Cancellation test user setup failed with status ${registered.status}.`);
  userIds.push(registered.body.user.id);
  const login = await request(app)
    .post("/api/v1/auth/login")
    .set("Origin", frontendOrigin)
    .send({ email: user.email, password });
  if (login.status !== 200)
    throw new Error(`Cancellation test login failed with status ${login.status}.`);
  tokens.set(user.email, login.body.accessToken as string);
};

const createEventAndBooking = async (
  index: number,
  startsAt: Date,
  seats: number,
  quantity: number,
) => {
  const code = `CANCEL-${suffix}-${index}`.toUpperCase();
  const result = await pool.query<{ id: string }>(
    "INSERT INTO events (event_code,name,venue,category,starts_at,ticket_price,available_seats) VALUES ($1,$2,'Ghaziabad','test',$3,'12.00',$4) RETURNING id",
    [code, `Cancellation Event ${index}`, startsAt, seats],
  );
  const event = { id: result.rows[0]!.id, code, seats };
  events.push(event);
  const booking = await pool.query<{ id: string }>(
    "INSERT INTO bookings (user_id,event_id,quantity,total_price) VALUES ($1,$2,$3,$4) RETURNING id",
    [userIds[0], event.id, quantity, (12 * quantity).toFixed(2)],
  );
  bookingIds.push(booking.rows[0]!.id);
  return bookingIds.at(-1)!;
};

beforeAll(async () => {
  for (const user of users) await registerAndLogin(user);
  await pool.query("UPDATE users SET role='ADMIN' WHERE id=$1", [userIds[2]]);
  await createEventAndBooking(1, new Date(Date.now() + 86_400_000), 5, 2);
  await createEventAndBooking(2, new Date(Date.now() - 86_400_000), 5, 2);
  await createEventAndBooking(3, new Date(Date.now() + 86_400_000), 1, 4);
});

afterAll(async () => {
  if (events.length) {
    await pool.query("DELETE FROM bookings WHERE event_id=ANY($1::uuid[])", [
      events.map(({ id }) => id),
    ]);
    await pool.query("DELETE FROM events WHERE id=ANY($1::uuid[])", [events.map(({ id }) => id)]);
  }
  if (userIds.length) await pool.query("DELETE FROM users WHERE id=ANY($1::uuid[])", [userIds]);
  await pool.end();
});

describe("POST /api/v1/bookings/:id/cancel", () => {
  it("cancels an owner's confirmed booking and restores its original ticket quantity once", async () => {
    const response = await request(app)
      .post(`/api/v1/bookings/${bookingIds[0]}/cancel`)
      .set("Authorization", `Bearer ${tokens.get(users[0]!.email)}`);
    expect(response.status).toBe(200);
    expect(response.body.booking).toMatchObject({ id: bookingIds[0], status: "CANCELLED" });
    expect(response.body.booking.cancelledAt).toEqual(expect.any(String));
    const inventory = await pool.query<{ available_seats: number }>(
      "SELECT available_seats FROM events WHERE id=$1",
      [events[0]!.id],
    );
    expect(inventory.rows[0]!.available_seats).toBe(7);
    const repeated = await request(app)
      .post(`/api/v1/bookings/${bookingIds[0]}/cancel`)
      .set("Authorization", `Bearer ${tokens.get(users[0]!.email)}`);
    expect(repeated.status).toBe(409);
    const afterRepeat = await pool.query<{ available_seats: number }>(
      "SELECT available_seats FROM events WHERE id=$1",
      [events[0]!.id],
    );
    expect(afterRepeat.rows[0]!.available_seats).toBe(7);

    const replacement = await request(app)
      .post(`/api/v1/events/${events[0]!.id}/book`)
      .set("Authorization", `Bearer ${tokens.get(users[0]!.email)}`)
      .send({ tickets: 5 });
    expect(replacement.status).toBe(201);
    expect(replacement.body.booking.tickets).toBe(5);
  });

  it("hides another user's booking from both regular users and administrators", async () => {
    for (const user of [users[1]!, users[2]!]) {
      const response = await request(app)
        .post(`/api/v1/bookings/${bookingIds[1]}/cancel`)
        .set("Authorization", `Bearer ${tokens.get(user.email)}`);
      expect(response.status).toBe(404);
    }
  });

  it("rejects cancellation after the event starts without changing inventory", async () => {
    const response = await request(app)
      .post(`/api/v1/bookings/${bookingIds[1]}/cancel`)
      .set("Authorization", `Bearer ${tokens.get(users[0]!.email)}`);
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("EVENT_ALREADY_STARTED");
    const inventory = await pool.query<{ available_seats: number }>(
      "SELECT available_seats FROM events WHERE id=$1",
      [events[1]!.id],
    );
    expect(inventory.rows[0]!.available_seats).toBe(5);
  });

  it("restores inventory only once when cancellation requests race", async () => {
    const sendCancellation = () =>
      request(app)
        .post(`/api/v1/bookings/${bookingIds[2]}/cancel`)
        .set("Authorization", `Bearer ${tokens.get(users[0]!.email)}`);
    const responses = await Promise.all([sendCancellation(), sendCancellation()]);
    expect(responses.map(({ status }) => status).sort()).toEqual([200, 409]);
    const inventory = await pool.query<{ available_seats: number }>(
      "SELECT available_seats FROM events WHERE id=$1",
      [events[2]!.id],
    );
    expect(inventory.rows[0]!.available_seats).toBe(5);
  });

  it("requires authentication and validates booking IDs", async () => {
    const unauthenticated = await request(app).post(`/api/v1/bookings/${bookingIds[0]}/cancel`);
    expect(unauthenticated.status).toBe(401);
    const invalidId = await request(app)
      .post("/api/v1/bookings/not-a-uuid/cancel")
      .set("Authorization", `Bearer ${tokens.get(users[0]!.email)}`);
    expect(invalidId.status).toBe(400);
  });
});
