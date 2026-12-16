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
  throw new Error("TEST_DATABASE_URL and DATABASE_URL are required for booking tests.");
}
if (new URL(testDatabaseUrl).pathname === new URL(applicationDatabaseUrl).pathname) {
  throw new Error("Booking tests require a database separate from DATABASE_URL.");
}

const { pool } = createDatabase(testDatabaseUrl);
const suffix = randomUUID();
const adminEmail = `booking-admin-${suffix}@example.test`;
const adminPassword = "booking-admin-password-123";
const userEmail = `booking-user-${suffix}@example.test`;
const userPassword = "booking-user-password-123";
const eventCodes: string[] = [];
let adminId: string;
let userId: string;
let adminAccessToken: string;
let userAccessToken: string;

const createEvent = async (options: { seats?: number; price?: string; startsAt?: string } = {}) => {
  const eventCode = `BOOKING-${randomUUID()}`.toUpperCase();
  eventCodes.push(eventCode);
  const response = await request(app)
    .post("/api/v1/events")
    .set("Authorization", `Bearer ${adminAccessToken}`)
    .send({
      eventCode,
      name: "Booking Test Event",
      venue: "Ghaziabad",
      category: `booking-${suffix}`,
      startsAt: options.startsAt ?? new Date(Date.now() + 86_400_000).toISOString(),
      ticketPrice: options.price ?? "19.95",
      availableSeats: options.seats ?? 8,
    });
  if (response.status !== 201)
    throw new Error(`Booking fixture creation failed with status ${response.status}.`);
  return response.body.event as { id: string; availableSeats: number };
};

beforeAll(async () => {
  await seedAdministrator({ name: "Booking Admin", email: adminEmail, password: adminPassword });
  const admin = await pool.query<{ id: string }>("SELECT id FROM users WHERE email = $1", [
    adminEmail,
  ]);
  adminId = admin.rows[0]!.id;
  const adminLogin = await request(app)
    .post("/api/v1/auth/login")
    .set("Origin", frontendOrigin)
    .send({ email: adminEmail, password: adminPassword });
  adminAccessToken = adminLogin.body.accessToken;

  const registered = await request(app)
    .post("/api/v1/auth/register")
    .send({ name: "Booking User", email: userEmail, password: userPassword });
  if (registered.status !== 201)
    throw new Error(`Booking user setup failed with status ${registered.status}.`);
  userId = registered.body.user.id;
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

describe("POST /api/v1/events/:id/book", () => {
  it("books tickets using exact database money arithmetic and persists the price snapshot", async () => {
    const event = await createEvent({ seats: 8, price: "0.10" });
    const booking = await request(app)
      .post(`/api/v1/events/${event.id}/book`)
      .set("Authorization", `Bearer ${userAccessToken}`)
      .send({ tickets: 3 });

    expect(booking.status).toBe(201);
    expect(booking.body.booking).toMatchObject({
      id: expect.any(String),
      eventId: event.id,
      tickets: 3,
      totalPrice: "0.30",
      status: "CONFIRMED",
    });
    const stored = await pool.query<{ user_id: string; quantity: number; total_price: string }>(
      "SELECT user_id, quantity, total_price FROM bookings WHERE id = $1",
      [booking.body.booking.id],
    );
    expect(stored.rows[0]).toMatchObject({ user_id: userId, quantity: 3, total_price: "0.30" });
    const seats = await pool.query<{ available_seats: number }>(
      "SELECT available_seats FROM events WHERE id = $1",
      [event.id],
    );
    expect(seats.rows[0]!.available_seats).toBe(5);
  });

  it("rejects invalid quantities without changing inventory or creating a booking", async () => {
    const event = await createEvent({ seats: 2 });
    const invalidQuantities = [0, -1, 1.5, "1", undefined];
    for (const tickets of invalidQuantities) {
      const body = tickets === undefined ? {} : { tickets };
      const result = await request(app)
        .post(`/api/v1/events/${event.id}/book`)
        .set("Authorization", `Bearer ${userAccessToken}`)
        .send(body);
      expect(result.status).toBe(400);
    }
    const tooMany = await request(app)
      .post(`/api/v1/events/${event.id}/book`)
      .set("Authorization", `Bearer ${userAccessToken}`)
      .send({ tickets: 3 });
    expect(tooMany.status).toBe(409);
    expect(tooMany.body.error.code).toBe("INSUFFICIENT_SEATS");

    const rows = await pool.query<{ available_seats: number; booking_count: number }>(
      "SELECT e.available_seats, count(b.id)::int AS booking_count FROM events e LEFT JOIN bookings b ON b.event_id=e.id WHERE e.id=$1 GROUP BY e.id",
      [event.id],
    );
    expect(rows.rows[0]).toEqual({ available_seats: 2, booking_count: 0 });
  });

  it("enforces the five-ticket per-user event limit across bookings", async () => {
    const event = await createEvent({ seats: 10 });
    const first = await request(app)
      .post(`/api/v1/events/${event.id}/book`)
      .set("Authorization", `Bearer ${userAccessToken}`)
      .send({ tickets: 4 });
    expect(first.status).toBe(201);

    const overLimit = await request(app)
      .post(`/api/v1/events/${event.id}/book`)
      .set("Authorization", `Bearer ${userAccessToken}`)
      .send({ tickets: 2 });
    expect(overLimit.status).toBe(409);
    expect(overLimit.body.error).toMatchObject({
      code: "USER_TICKET_LIMIT_REACHED",
      message: "You can book up to 5 tickets for this event.",
    });

    const tooManyInOneRequest = await request(app)
      .post(`/api/v1/events/${event.id}/book`)
      .set("Authorization", `Bearer ${userAccessToken}`)
      .send({ tickets: 6 });
    expect(tooManyInOneRequest.status).toBe(400);

    const state = await pool.query<{ available_seats: number; booking_count: number }>(
      "SELECT e.available_seats, count(b.id)::int AS booking_count FROM events e LEFT JOIN bookings b ON b.event_id=e.id WHERE e.id=$1 GROUP BY e.id",
      [event.id],
    );
    expect(state.rows[0]).toEqual({ available_seats: 6, booking_count: 1 });
  });

  it("rejects events that have started and events that do not exist", async () => {
    const pastEvent = await createEvent({ startsAt: new Date(Date.now() - 60_000).toISOString() });
    const past = await request(app)
      .post(`/api/v1/events/${pastEvent.id}/book`)
      .set("Authorization", `Bearer ${userAccessToken}`)
      .send({ tickets: 1 });
    expect(past.status).toBe(409);
    expect(past.body.error.code).toBe("EVENT_ALREADY_STARTED");

    const missing = await request(app)
      .post(`/api/v1/events/${randomUUID()}/book`)
      .set("Authorization", `Bearer ${userAccessToken}`)
      .send({ tickets: 1 });
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe("EVENT_NOT_FOUND");
  });

  it("does not oversell when concurrent requests compete for the remaining seats", async () => {
    const event = await createEvent({ seats: 5 });
    const attempts = await Promise.all([
      request(app)
        .post(`/api/v1/events/${event.id}/book`)
        .set("Authorization", `Bearer ${userAccessToken}`)
        .send({ tickets: 4 }),
      request(app)
        .post(`/api/v1/events/${event.id}/book`)
        .set("Authorization", `Bearer ${userAccessToken}`)
        .send({ tickets: 4 }),
    ]);
    expect(attempts.map((result) => result.status).sort()).toEqual([201, 409]);
    const state = await pool.query<{ available_seats: number; booking_count: number }>(
      "SELECT e.available_seats, count(b.id)::int AS booking_count FROM events e LEFT JOIN bookings b ON b.event_id=e.id WHERE e.id=$1 GROUP BY e.id",
      [event.id],
    );
    expect(state.rows[0]).toEqual({ available_seats: 1, booking_count: 1 });
  });

  it("preserves inventory when booking races an atomic administrator seat addition", async () => {
    const event = await createEvent({ seats: 3 });
    const [booking, addition] = await Promise.all([
      request(app)
        .post(`/api/v1/events/${event.id}/book`)
        .set("Authorization", `Bearer ${userAccessToken}`)
        .send({ tickets: 5 }),
      request(app)
        .post(`/api/v1/events/${event.id}/add-seats`)
        .set("Authorization", `Bearer ${adminAccessToken}`)
        .send({ seats: 4 }),
    ]);

    expect(addition.status).toBe(200);
    expect([201, 409]).toContain(booking.status);
    if (booking.status === 409) expect(booking.body.error.code).toBe("INSUFFICIENT_SEATS");
    const state = await pool.query<{ available_seats: number; booked_tickets: number }>(
      "SELECT e.available_seats, COALESCE(sum(b.quantity), 0)::int AS booked_tickets FROM events e LEFT JOIN bookings b ON b.event_id=e.id WHERE e.id=$1 GROUP BY e.id",
      [event.id],
    );
    expect(state.rows[0]!.available_seats + state.rows[0]!.booked_tickets).toBe(7);
  });

  it("rolls back the seat deduction if inserting the booking fails", async () => {
    const event = await createEvent({ seats: 6 });
    const functionName = `reject_booking_${randomUUID().replaceAll("-", "")}`;
    const triggerName = `reject_booking_${randomUUID().replaceAll("-", "")}`;
    await pool.query(
      `CREATE FUNCTION ${functionName}() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.event_id = '${event.id}'::uuid THEN RAISE EXCEPTION 'forced booking insert failure'; END IF; RETURN NEW; END $$`,
    );
    await pool.query(
      `CREATE TRIGGER ${triggerName} BEFORE INSERT ON bookings FOR EACH ROW EXECUTE FUNCTION ${functionName}()`,
    );

    try {
      const response = await request(app)
        .post(`/api/v1/events/${event.id}/book`)
        .set("Authorization", `Bearer ${userAccessToken}`)
        .send({ tickets: 2 });
      expect(response.status).toBe(500);
      const state = await pool.query<{ available_seats: number; booking_count: number }>(
        "SELECT e.available_seats, count(b.id)::int AS booking_count FROM events e LEFT JOIN bookings b ON b.event_id=e.id WHERE e.id=$1 GROUP BY e.id",
        [event.id],
      );
      expect(state.rows[0]).toEqual({ available_seats: 6, booking_count: 0 });
    } finally {
      await pool.query(`DROP TRIGGER ${triggerName} ON bookings`);
      await pool.query(`DROP FUNCTION ${functionName}()`);
    }
  });
});
