import "dotenv/config";
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../src/app.js";
import { createDatabase } from "../../src/db/index.js";
import { hashRefreshToken } from "../../src/utils/token.util.js";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const applicationDatabaseUrl = process.env.DATABASE_URL;
const frontendOrigin = process.env.FRONTEND_ORIGIN ?? "http://localhost:5173";

if (!testDatabaseUrl || !applicationDatabaseUrl) {
  throw new Error("TEST_DATABASE_URL and DATABASE_URL are required for auth integration tests.");
}

if (new URL(testDatabaseUrl).pathname === new URL(applicationDatabaseUrl).pathname) {
  throw new Error("Auth integration tests require a database separate from DATABASE_URL.");
}

const { pool } = createDatabase(testDatabaseUrl);
const refreshCookie = (setCookie: string[] | undefined): string => {
  const cookie = setCookie?.find((value) => value.startsWith("refreshToken="));
  if (!cookie) throw new Error("Expected refresh token cookie.");
  return cookie.split(";")[0]!;
};

afterAll(async () => {
  await pool.end();
});

describe("authentication session lifecycle", () => {
  it("rotates refresh tokens atomically and only revokes the matching session token", async () => {
    const email = `session-${randomUUID()}@example.test`;
    const password = "example-password";
    let userId: string | undefined;

    try {
      const registered = await request(app)
        .post("/api/v1/auth/register")
        .send({ name: "Session User", email, password });
      expect(registered.status).toBe(201);
      userId = registered.body.user.id;

      const login = await request(app)
        .post("/api/v1/auth/login")
        .set("Origin", frontendOrigin)
        .send({ email, password });
      expect(login.status).toBe(200);
      const oldCookie = refreshCookie(login.headers["set-cookie"] as string[] | undefined);
      const oldToken = oldCookie.slice("refreshToken=".length);

      const refreshTokenAsAccess = await request(app)
        .get("/api/v1/auth/me")
        .set("Authorization", `Bearer ${oldToken}`);
      expect(refreshTokenAsAccess.status).toBe(401);

      const accessTokenAsRefresh = await request(app)
        .post("/api/v1/auth/refresh")
        .set("Origin", frontendOrigin)
        .set("Cookie", `refreshToken=${login.body.accessToken}`);
      expect(accessTokenAsRefresh.status).toBe(401);

      const untrustedRefresh = await request(app)
        .post("/api/v1/auth/refresh")
        .set("Cookie", oldCookie);
      expect(untrustedRefresh.status).toBe(403);

      const me = await request(app)
        .get("/api/v1/auth/me")
        .set("Authorization", `Bearer ${login.body.accessToken}`);
      expect(me.status).toBe(200);
      expect(me.body).toMatchObject({ id: userId, email, role: "USER" });
      expect(me.body).not.toHaveProperty("passwordHash");

      const refreshAttempts = await Promise.all([
        request(app)
          .post("/api/v1/auth/refresh")
          .set("Origin", frontendOrigin)
          .set("Cookie", oldCookie),
        request(app)
          .post("/api/v1/auth/refresh")
          .set("Origin", frontendOrigin)
          .set("Cookie", oldCookie),
      ]);
      expect(refreshAttempts.map((response) => response.status).sort()).toEqual([200, 401]);

      const rejectedRefresh = refreshAttempts.find((response) => response.status === 401)!;
      expect(rejectedRefresh.headers["set-cookie"]).toBeUndefined();

      const missingRefresh = await request(app)
        .post("/api/v1/auth/refresh")
        .set("Origin", frontendOrigin);
      expect(missingRefresh.status).toBe(401);
      expect(missingRefresh.headers["set-cookie"]).toBeUndefined();

      const refreshed = refreshAttempts.find((response) => response.status === 200)!;
      const newCookie = refreshCookie(refreshed.headers["set-cookie"] as string[] | undefined);
      const newToken = newCookie.slice("refreshToken=".length);
      expect(newToken).not.toBe(oldToken);
      expect(refreshed.body.accessToken).toEqual(expect.any(String));

      const storedBeforeStaleLogout = await pool.query<{ refresh_token_hash: string | null }>(
        "SELECT refresh_token_hash FROM users WHERE id = $1",
        [userId],
      );
      expect(storedBeforeStaleLogout.rows[0]?.refresh_token_hash).toBe(hashRefreshToken(newToken));

      const staleLogout = await request(app)
        .post("/api/v1/auth/logout")
        .set("Origin", frontendOrigin)
        .set("Cookie", oldCookie);
      expect(staleLogout.status).toBe(200);
      const afterStaleLogout = await pool.query<{ refresh_token_hash: string | null }>(
        "SELECT refresh_token_hash FROM users WHERE id = $1",
        [userId],
      );
      expect(afterStaleLogout.rows[0]?.refresh_token_hash).toBe(hashRefreshToken(newToken));
      const stillAuthenticated = await request(app)
        .get("/api/v1/auth/me")
        .set("Authorization", `Bearer ${refreshed.body.accessToken}`);
      expect(stillAuthenticated.status).toBe(200);

      const logout = await request(app)
        .post("/api/v1/auth/logout")
        .set("Origin", frontendOrigin)
        .set("Cookie", newCookie);
      expect(logout.status).toBe(200);
      const afterLogout = await pool.query<{ refresh_token_hash: string | null }>(
        "SELECT refresh_token_hash FROM users WHERE id = $1",
        [userId],
      );
      expect(afterLogout.rows[0]?.refresh_token_hash).toBeNull();
      const rejectedAfterLogout = await request(app)
        .get("/api/v1/auth/me")
        .set("Authorization", `Bearer ${refreshed.body.accessToken}`);
      expect(rejectedAfterLogout.status).toBe(401);

      const secondLogin = await request(app)
        .post("/api/v1/auth/login")
        .set("Origin", frontendOrigin)
        .send({ email, password });
      expect(secondLogin.status).toBe(200);
      const bearerOnlyLogout = await request(app)
        .post("/api/v1/auth/logout")
        .set("Origin", frontendOrigin)
        .set("Authorization", `Bearer ${secondLogin.body.accessToken}`);
      expect(bearerOnlyLogout.status).toBe(200);
      const rejectedBearerAfterLogout = await request(app)
        .get("/api/v1/auth/me")
        .set("Authorization", `Bearer ${secondLogin.body.accessToken}`);
      expect(rejectedBearerAfterLogout.status).toBe(401);
    } finally {
      if (userId) await pool.query("DELETE FROM users WHERE id = $1", [userId]);
    }
  });
});
