import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../../src/app";

describe("GET /api/v1/healthcheck", () => {
  it("should return 200 when the API is running", async () => {
    const response = await request(app).get("/api/v1/healthcheck");

    expect(response.status).toBe(200);
  });

  it("also serves the assessment's unversioned healthcheck route", async () => {
    const response = await request(app).get("/api/healthcheck");

    expect(response.status).toBe(200);
  });

  it("keeps the assessment routes available alongside v1", async () => {
    const responses = await Promise.all([
      request(app).post("/api/auth/register").send({}),
      request(app).get("/api/events"),
      request(app).get("/api/events/search"),
      request(app).get("/api/bookings/me"),
    ]);

    expect(responses.map(({ status }) => status)).toEqual([400, 401, 401, 401]);
  });
});
