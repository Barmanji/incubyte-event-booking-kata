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
  throw new Error("TEST_DATABASE_URL and DATABASE_URL are required for event lifecycle tests.");
}
if (new URL(testDatabaseUrl).pathname === new URL(applicationDatabaseUrl).pathname) {
  throw new Error("Event lifecycle tests require a database separate from DATABASE_URL.");
}

const { pool } = createDatabase(testDatabaseUrl);
const adminEmail = `lifecycle-admin-${randomUUID()}@example.test`;
const adminPassword = "lifecycle-admin-password-123";
const eventCodes: string[] = [];
let adminId: string;
let accessToken: string;

const createEvent = async (startsAt = new Date(Date.now() + 86_400_000).toISOString()) => {
  const eventCode = `LIFECYCLE-${randomUUID()}`.toUpperCase();
  eventCodes.push(eventCode);
  const response = await request(app)
    .post("/api/v1/events")
    .set("Authorization", `Bearer ${accessToken}`)
    .send({
      eventCode,
      name: "Lifecycle Event",
      venue: "Ghaziabad",
      category: "conference",
      startsAt,
      ticketPrice: "20.00",
      availableSeats: 42,
    });
  if (response.status !== 201)
    throw new Error(`Event fixture creation failed with status ${response.status}.`);
  return response.body.event as {
    id: string;
    eventCode: string;
    availableSeats: number;
    updatedAt: string;
  };
};

beforeAll(async () => {
  await seedAdministrator({ name: "Lifecycle Admin", email: adminEmail, password: adminPassword });
  const admin = await pool.query<{ id: string }>("SELECT id FROM users WHERE email = $1", [
    adminEmail,
  ]);
  adminId = admin.rows[0]!.id;
  const login = await request(app)
    .post("/api/v1/auth/login")
    .set("Origin", frontendOrigin)
    .send({ email: adminEmail, password: adminPassword });
  accessToken = login.body.accessToken;
});

afterAll(async () => {
  if (eventCodes.length) {
    await pool.query(
      "DELETE FROM bookings WHERE event_id IN (SELECT id FROM events WHERE event_code = ANY($1::varchar[]))",
      [eventCodes],
    );
    await pool.query("DELETE FROM events WHERE event_code = ANY($1::varchar[])", [eventCodes]);
  }
  if (adminId) await pool.query("DELETE FROM users WHERE id = $1", [adminId]);
  await pool.end();
});

describe("event update and deletion", () => {
  it("updates the full editable representation without overwriting inventory", async () => {
    const event = await createEvent();
    await pool.query("UPDATE events SET updated_at = now() - interval '1 day' WHERE id = $1", [
      event.id,
    ]);

    const updated = await request(app)
      .put(`/api/v1/events/${event.id}`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        eventCode: event.eventCode.toLowerCase(),
        name: "Revised Event",
        venue: "New Delhi",
        category: "concert",
        startsAt: new Date(Date.now() + 2 * 86_400_000).toISOString(),
        ticketPrice: "25.50",
      });

    expect(updated.status).toBe(200);
    expect(updated.body.event).toMatchObject({
      eventCode: event.eventCode,
      name: "Revised Event",
      venue: "New Delhi",
      category: "concert",
      ticketPrice: "25.50",
      availableSeats: 42,
    });
    expect(new Date(updated.body.event.updatedAt).getTime()).toBeGreaterThan(
      new Date(event.updatedAt).getTime(),
    );
  });

  it("rejects duplicate event codes and malformed update payloads", async () => {
    const first = await createEvent();
    const second = await createEvent();
    const duplicate = await request(app)
      .put(`/api/v1/events/${second.id}`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        eventCode: first.eventCode.toLowerCase(),
        name: "Duplicate Code",
        venue: "New Delhi",
        category: "concert",
        startsAt: new Date(Date.now() + 86_400_000).toISOString(),
        ticketPrice: "25.00",
      });
    expect(duplicate.status, JSON.stringify(duplicate.body)).toBe(409);
    expect(duplicate.body.error.code).toBe("EVENT_CODE_ALREADY_EXISTS");

    const inventoryOverride = await request(app)
      .put(`/api/v1/events/${second.id}`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        eventCode: second.eventCode,
        name: "Invalid Inventory Override",
        venue: "New Delhi",
        category: "concert",
        startsAt: new Date(Date.now() + 86_400_000).toISOString(),
        ticketPrice: "25.00",
        availableSeats: 900,
      });
    expect(inventoryOverride.status).toBe(400);
  });

  it("only allows confirmed-booking events to be rescheduled into the future", async () => {
    const event = await createEvent();
    await pool.query(
      "INSERT INTO bookings (user_id, event_id, quantity, total_price) VALUES ($1, $2, 1, '20.00')",
      [adminId, event.id],
    );
    const input = {
      eventCode: event.eventCode,
      name: "Rescheduled Event",
      venue: "New Delhi",
      category: "conference",
      ticketPrice: "20.00",
    };

    const intoPast = await request(app)
      .put(`/api/v1/events/${event.id}`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        ...input,
        startsAt: new Date(Date.now() - 60_000).toISOString(),
      });
    expect(intoPast.status).toBe(409);
    expect(intoPast.body.error.code).toBe("RESCHEDULE_REQUIRES_FUTURE_TIME");

    const future = await request(app)
      .put(`/api/v1/events/${event.id}`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        ...input,
        startsAt: new Date(Date.now() + 2 * 86_400_000).toISOString(),
      });
    expect(future.status).toBe(200);
  });

  it("preserves events with any booking history and deletes an unbooked event", async () => {
    const booked = await createEvent();
    await pool.query(
      "INSERT INTO bookings (user_id, event_id, quantity, total_price, status, cancelled_at) VALUES ($1, $2, 1, '20.00', 'CANCELLED', now())",
      [adminId, booked.id],
    );
    const conflict = await request(app)
      .delete(`/api/v1/events/${booked.id}`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(conflict.status).toBe(409);
    expect(conflict.body.error.code).toBe("EVENT_HAS_BOOKINGS");

    const unbooked = await createEvent();
    const deleted = await request(app)
      .delete(`/api/v1/events/${unbooked.id}`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(deleted.status).toBe(204);
  });

  it("rejects malformed or missing event identifiers", async () => {
    const malformed = await request(app)
      .put("/api/v1/events/not-a-uuid")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({});
    expect(malformed.status).toBe(400);
    const missing = await request(app)
      .delete(`/api/v1/events/${randomUUID()}`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(missing.status).toBe(404);
  });
});
