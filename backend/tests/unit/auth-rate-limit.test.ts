import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createAuthRateLimiter } from "../../src/middlewares/auth-rate-limit.middleware.js";

describe("authentication rate limiter", () => {
  it("returns a consistent 429 response after the configured request limit", async () => {
    const app = express();
    app.post("/login", createAuthRateLimiter(2, 60_000), (_request, response) =>
      response.sendStatus(200),
    );

    expect((await request(app).post("/login")).status).toBe(200);
    expect((await request(app).post("/login")).status).toBe(200);
    const limited = await request(app).post("/login");

    expect(limited.status).toBe(429);
    expect(limited.body).toEqual({
      error: {
        code: "RATE_LIMIT_EXCEEDED",
        message: "Too many authentication attempts. Try again later.",
      },
    });
    expect(limited.headers).toHaveProperty("ratelimit-limit", "2");
  });
});
