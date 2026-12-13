import "dotenv/config";
import express from "express";
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../src/app.js";
import { createDatabase } from "../../src/db/index.js";
import { authenticate, requireAdmin } from "../../src/middlewares/auth.middleware.js";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const applicationDatabaseUrl = process.env.DATABASE_URL;

if (!testDatabaseUrl || !applicationDatabaseUrl) {
  throw new Error("TEST_DATABASE_URL and DATABASE_URL are required for auth integration tests.");
}

if (new URL(testDatabaseUrl).pathname === new URL(applicationDatabaseUrl).pathname) {
  throw new Error("Auth integration tests require a database separate from DATABASE_URL.");
}

const { pool } = createDatabase(testDatabaseUrl);
const frontendOrigin = process.env.FRONTEND_ORIGIN ?? "http://localhost:5173";
const protectedApp = express();
protectedApp.get("/user", authenticate, (req, res) => res.json(req.authenticatedUser));
protectedApp.get("/admin", authenticate, requireAdmin, (req, res) =>
  res.json(req.authenticatedUser),
);

afterAll(async () => {
  await pool.end();
});

describe("authentication and administrator middleware", () => {
  it("rejects missing access tokens and reflects current database roles", async () => {
    const email = `middleware-${randomUUID()}@example.test`;
    const password = "example-password";
    let userId: string | undefined;

    try {
      const registered = await request(app).post("/api/v1/auth/register").send({
        name: "Middleware User",
        email,
        password,
      });
      expect(registered.status).toBe(201);
      userId = registered.body.user.id;

      const loggedIn = await request(app)
        .post("/api/v1/auth/login")
        .set("Origin", frontendOrigin)
        .send({ email, password });
      expect(loggedIn.status).toBe(200);
      const accessToken = loggedIn.body.accessToken as string;

      const missingToken = await request(protectedApp).get("/user");
      expect(missingToken.status).toBe(401);

      const userResponse = await request(protectedApp)
        .get("/user")
        .set("Authorization", `Bearer ${accessToken}`);
      expect(userResponse.status).toBe(200);
      expect(userResponse.body).toEqual({ id: userId, role: "USER" });

      const forbidden = await request(protectedApp)
        .get("/admin")
        .set("Authorization", `Bearer ${accessToken}`);
      expect(forbidden.status).toBe(403);

      await pool.query("UPDATE users SET role = 'ADMIN' WHERE id = $1", [userId]);
      const promoted = await request(protectedApp)
        .get("/admin")
        .set("Authorization", `Bearer ${accessToken}`);
      expect(promoted.status).toBe(200);
      expect(promoted.body.role).toBe("ADMIN");
    } finally {
      if (userId) await pool.query("DELETE FROM users WHERE id = $1", [userId]);
    }
  });
});
