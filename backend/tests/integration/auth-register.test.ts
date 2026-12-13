import "dotenv/config";
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../src/app.js";
import { createDatabase } from "../../src/db/index.js";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const applicationDatabaseUrl = process.env.DATABASE_URL;

if (!testDatabaseUrl || !applicationDatabaseUrl) {
  throw new Error("TEST_DATABASE_URL and DATABASE_URL are required for auth integration tests.");
}

if (new URL(testDatabaseUrl).pathname === new URL(applicationDatabaseUrl).pathname) {
  throw new Error("Auth integration tests require a database separate from DATABASE_URL.");
}

const { pool } = createDatabase(testDatabaseUrl);

afterAll(async () => {
  await pool.end();
});

describe("POST /api/v1/auth/register", () => {
  it("creates a USER and returns only sanitized user information", async () => {
    const email = `register-${randomUUID()}@example.test`;

    try {
      const response = await request(app).post("/api/v1/auth/register").send({
        name: "Example User",
        email: email.toUpperCase(),
        password: "example-password",
      });

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({
        user: {
          id: expect.any(String),
          name: "Example User",
          email,
          role: "USER",
        },
      });
      expect(response.body.user).not.toHaveProperty("passwordHash");
      expect(response.body.user).not.toHaveProperty("refreshTokenHash");
      expect(response.body.user).not.toHaveProperty("password_hash");

      const storedUser = await pool.query<{ role: string; password_hash: string }>(
        "SELECT role, password_hash FROM users WHERE email = $1",
        [email],
      );

      expect(storedUser.rows[0]?.role).toBe("USER");
      expect(storedUser.rows[0]?.password_hash).not.toBe("example-password");
    } finally {
      await pool.query("DELETE FROM users WHERE email = $1", [email]);
    }
  });

  it("reports a duplicate email as a conflict after normalization", async () => {
    const email = `duplicate-${randomUUID()}@example.test`;
    const registration = { name: "Example User", email, password: "example-password" };

    try {
      expect((await request(app).post("/api/v1/auth/register").send(registration)).status).toBe(
        201,
      );
      const duplicate = await request(app)
        .post("/api/v1/auth/register")
        .send({ ...registration, email: email.toUpperCase() });
      expect(duplicate.status).toBe(409);
      expect(duplicate.body.error.code).toBe("EMAIL_ALREADY_EXISTS");
    } finally {
      await pool.query("DELETE FROM users WHERE email = $1", [email]);
    }
  });

  it("allows only one concurrent registration for the same email", async () => {
    const email = `concurrent-${randomUUID()}@example.test`;
    const registration = { name: "Example User", email, password: "example-password" };

    try {
      const responses = await Promise.all([
        request(app).post("/api/v1/auth/register").send(registration),
        request(app).post("/api/v1/auth/register").send(registration),
      ]);
      expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
    } finally {
      await pool.query("DELETE FROM users WHERE email = $1", [email]);
    }
  });
});
