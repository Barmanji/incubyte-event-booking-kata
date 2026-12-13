import "dotenv/config";
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { createDatabase } from "../../src/db/index.js";
import { seedAdministrator } from "../../src/seeds/admin.seed.js";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const applicationDatabaseUrl = process.env.DATABASE_URL;

if (!testDatabaseUrl || !applicationDatabaseUrl) {
  throw new Error("TEST_DATABASE_URL and DATABASE_URL are required for seed integration tests.");
}

if (new URL(testDatabaseUrl).pathname === new URL(applicationDatabaseUrl).pathname) {
  throw new Error("Seed integration tests require a database separate from DATABASE_URL.");
}

const { pool } = createDatabase(testDatabaseUrl);

afterAll(async () => {
  await pool.end();
});

describe("administrator seed", () => {
  it("creates an admin when the email is unused and does not change it on rerun", async () => {
    const email = `seed-${randomUUID()}@example.test`;
    const input = { name: "Seed Admin", email, password: "admin-password-123" };

    try {
      expect(await seedAdministrator(input)).toBe("created");
      const before = await pool.query<{ id: string; role: string; password_hash: string }>(
        "SELECT id, role, password_hash FROM users WHERE email = $1",
        [email],
      );
      expect(before.rows[0]?.role).toBe("ADMIN");
      expect(before.rows[0]?.password_hash).not.toBe(input.password);

      expect(await seedAdministrator({ ...input, password: "different-password-123" })).toBe(
        "already_admin",
      );
      const after = await pool.query<{ id: string; password_hash: string }>(
        "SELECT id, password_hash FROM users WHERE email = $1",
        [email],
      );
      expect(after.rows[0]).toEqual({
        id: before.rows[0]?.id,
        password_hash: before.rows[0]?.password_hash,
      });
    } finally {
      await pool.query("DELETE FROM users WHERE email = $1", [email]);
    }
  });

  it("fails safely when the configured email already belongs to a USER", async () => {
    const email = `seed-conflict-${randomUUID()}@example.test`;
    await pool.query("INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)", [
      "Existing User",
      email,
      "preserve-this-hash",
    ]);

    try {
      await expect(
        seedAdministrator({ name: "Seed Admin", email, password: "admin-password-123" }),
      ).rejects.toMatchObject({ code: "ADMIN_SEED_CONFLICT" });
      const existing = await pool.query<{ role: string; password_hash: string }>(
        "SELECT role, password_hash FROM users WHERE email = $1",
        [email],
      );
      expect(existing.rows[0]).toEqual({ role: "USER", password_hash: "preserve-this-hash" });
    } finally {
      await pool.query("DELETE FROM users WHERE email = $1", [email]);
    }
  });
});
