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

describe("users table constraints", () => {
  it("generates an ID, timestamps, and USER role by default", async () => {
    const email = `user-${randomUUID()}@example.test`;
    let userCreated = false;

    try {
      const result = await pool.query<{
        id: string;
        role: string;
        created_at: Date;
        updated_at: Date;
      }>(
        `INSERT INTO users (name, email, password_hash)
         VALUES ($1, $2, $3)
         RETURNING id, role, created_at, updated_at`,
        ["Test User", email, "hashed-password"],
      );
      userCreated = true;

      expect(result.rows[0]).toMatchObject({ role: "USER" });
      expect(result.rows[0]?.id).toMatch(/^[0-9a-f-]{36}$/i);
      expect(result.rows[0]?.created_at).toBeInstanceOf(Date);
      expect(result.rows[0]?.updated_at).toBeInstanceOf(Date);
    } finally {
      if (userCreated) {
        await pool.query("DELETE FROM users WHERE email = $1", [email]);
      }
    }
  });

  it("rejects duplicate emails regardless of letter case", async () => {
    const email = `user-${randomUUID()}@example.test`;
    let userCreated = false;

    try {
      await pool.query("INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)", [
        "Test User",
        email,
        "hashed-password",
      ]);
      userCreated = true;

      await expect(
        pool.query("INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)", [
          "Second User",
          email.toUpperCase(),
          "another-hash",
        ]),
      ).rejects.toMatchObject({ code: "23505" });
    } finally {
      if (userCreated) {
        await pool.query("DELETE FROM users WHERE lower(email) = lower($1)", [email]);
      }
    }
  });

  it("requires name, email, and password hash", async () => {
    await expect(
      pool.query("INSERT INTO users (email) VALUES ($1)", [
        `missing-fields-${randomUUID()}@example.test`,
      ]),
    ).rejects.toMatchObject({ code: "23502" });
  });
});
