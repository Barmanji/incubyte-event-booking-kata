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

const createUser = async () => {
  const result = await pool.query<{ id: string }>(
    `INSERT INTO users (name, email, password_hash)
     VALUES ($1, $2, $3) RETURNING id`,
    ["Booking Schema User", `user-${randomUUID()}@example.test`, "hashed-password"],
  );

  return result.rows[0]!.id;
};

const createEvent = async () => {
  const result = await pool.query<{ id: string }>(
    `INSERT INTO events (event_code, name, venue, category, starts_at, ticket_price, available_seats)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [
      `EVT-${randomUUID()}`,
      "Booking Schema Event",
      "Test Venue",
      "concert",
      new Date(),
      "49.99",
      10,
    ],
  );

  return result.rows[0]!.id;
};

const insertBooking = (userId: string, eventId: string, quantity = 2, totalPrice = "99.98") =>
  pool.query(
    `INSERT INTO bookings (user_id, event_id, quantity, total_price)
     VALUES ($1, $2, $3, $4)`,
    [userId, eventId, quantity, totalPrice],
  );

describe("bookings table constraints", () => {
  it("stores the historical total and defaults status to CONFIRMED", async () => {
    const userId = await createUser();
    const eventId = await createEvent();
    let bookingCreated = false;

    try {
      const result = await pool.query<{
        id: string;
        quantity: number;
        total_price: string;
        status: string;
        booked_at: Date;
      }>(
        `INSERT INTO bookings (user_id, event_id, quantity, total_price)
         VALUES ($1, $2, $3, $4)
         RETURNING id, quantity, total_price, status, booked_at`,
        [userId, eventId, 2, "99.98"],
      );
      bookingCreated = true;

      expect(result.rows[0]).toMatchObject({
        quantity: 2,
        total_price: "99.98",
        status: "CONFIRMED",
      });
      expect(result.rows[0]?.id).toMatch(/^[0-9a-f-]{36}$/i);
      expect(result.rows[0]?.booked_at).toBeInstanceOf(Date);
    } finally {
      if (bookingCreated) {
        await pool.query("DELETE FROM bookings WHERE user_id = $1 AND event_id = $2", [
          userId,
          eventId,
        ]);
      }
      await pool.query("DELETE FROM events WHERE id = $1", [eventId]);
      await pool.query("DELETE FROM users WHERE id = $1", [userId]);
    }
  });

  it("requires positive quantities and non-negative totals", async () => {
    const userId = await createUser();
    const eventId = await createEvent();

    try {
      await expect(insertBooking(userId, eventId, 0)).rejects.toMatchObject({ code: "23514" });
      await expect(insertBooking(userId, eventId, 1, "-0.01")).rejects.toMatchObject({
        code: "23514",
      });
    } finally {
      await pool.query("DELETE FROM events WHERE id = $1", [eventId]);
      await pool.query("DELETE FROM users WHERE id = $1", [userId]);
    }
  });

  it("requires valid user and event references and preserves history on parent deletion", async () => {
    const userId = await createUser();
    const eventId = await createEvent();
    let bookingCreated = false;

    try {
      await expect(insertBooking(randomUUID(), eventId)).rejects.toMatchObject({ code: "23503" });
      await expect(insertBooking(userId, randomUUID())).rejects.toMatchObject({ code: "23503" });

      await insertBooking(userId, eventId);
      bookingCreated = true;

      await expect(pool.query("DELETE FROM users WHERE id = $1", [userId])).rejects.toMatchObject({
        code: "23503",
      });
      await expect(pool.query("DELETE FROM events WHERE id = $1", [eventId])).rejects.toMatchObject(
        {
          code: "23503",
        },
      );
    } finally {
      if (bookingCreated) {
        await pool.query("DELETE FROM bookings WHERE user_id = $1 AND event_id = $2", [
          userId,
          eventId,
        ]);
      }
      await pool.query("DELETE FROM events WHERE id = $1", [eventId]);
      await pool.query("DELETE FROM users WHERE id = $1", [userId]);
    }
  });
});
