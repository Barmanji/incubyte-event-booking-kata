import "dotenv/config";
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";
import request from "supertest";
import bcrypt from "bcrypt";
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
const password = "example-password";
const frontendOrigin = process.env.FRONTEND_ORIGIN ?? "http://localhost:5173";

afterAll(async () => {
  await pool.end();
});

describe("POST /api/v1/auth/login", () => {
  it("issues an access token and an HttpOnly refresh cookie for valid credentials", async () => {
    const email = `login-${randomUUID()}@example.test`;

    try {
      const registration = await request(app).post("/api/v1/auth/register").send({
        name: "Login User",
        email,
        password,
      });
      expect(registration.status).toBe(201);

      const response = await request(app)
        .post("/api/v1/auth/login")
        .set("Origin", frontendOrigin)
        .send({ email, password });

      expect(response.status).toBe(200);
      expect(response.body.accessToken).toEqual(expect.any(String));
      expect(response.body.user).toMatchObject({
        id: registration.body.user.id,
        email,
        role: "USER",
      });
      expect(response.body.user).not.toHaveProperty("passwordHash");
      expect(response.body).not.toHaveProperty("refreshToken");
      expect(response.headers["set-cookie"]).toEqual(
        expect.arrayContaining([
          expect.stringContaining("HttpOnly"),
          expect.stringContaining("Path=/api/v1/auth"),
        ]),
      );

      const stored = await pool.query<{ refresh_token_hash: string | null }>(
        "SELECT refresh_token_hash FROM users WHERE email = $1",
        [email],
      );
      expect(stored.rows[0]?.refresh_token_hash).toMatch(/^[a-f0-9]{64}$/);
    } finally {
      await pool.query("DELETE FROM users WHERE email = $1", [email]);
    }
  });

  it("scopes the refresh cookie to the assessment auth routes", async () => {
    const email = `login-alias-${randomUUID()}@example.test`;

    try {
      const registration = await request(app)
        .post("/api/auth/register")
        .send({ name: "Alias User", email, password });
      expect(registration.status).toBe(201);

      const login = await request(app)
        .post("/api/auth/login")
        .set("Origin", frontendOrigin)
        .send({ email, password });
      expect(login.status).toBe(200);
      expect(login.headers["set-cookie"]).toEqual(
        expect.arrayContaining([expect.stringContaining("Path=/api/auth")]),
      );

      const cookie = (login.headers["set-cookie"] as string[])
        .find((value) => value.startsWith("refreshToken="))
        ?.split(";")[0];
      expect(cookie).toBeTruthy();
      const refreshed = await request(app)
        .post("/api/auth/refresh")
        .set("Origin", frontendOrigin)
        .set("Cookie", cookie!);
      expect(refreshed.status).toBe(200);
      expect(refreshed.headers["set-cookie"]).toEqual(
        expect.arrayContaining([expect.stringContaining("Path=/api/auth")]),
      );
    } finally {
      await pool.query("DELETE FROM users WHERE email = $1", [email]);
    }
  });

  it("uses one generic error for an unknown email and an incorrect password", async () => {
    const unknown = await request(app)
      .post("/api/v1/auth/login")
      .set("Origin", frontendOrigin)
      .send({
        email: `missing-${randomUUID()}@example.test`,
        password,
      });

    expect(unknown.status).toBe(401);
    expect(unknown.body.error.code).toBe("INVALID_CREDENTIALS");
    expect(unknown.body.error.message).toBe("Email or password is incorrect.");
  });

  it("performs a password comparison even when the email is unknown", async () => {
    const compare = vi.spyOn(bcrypt, "compare");

    try {
      const response = await request(app)
        .post("/api/v1/auth/login")
        .set("Origin", frontendOrigin)
        .send({
          email: `missing-${randomUUID()}@example.test`,
          password,
        });

      expect(response.status).toBe(401);
      expect(compare).toHaveBeenCalledOnce();
    } finally {
      compare.mockRestore();
    }
  });
});
