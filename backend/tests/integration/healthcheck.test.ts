import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../../src/app";

describe("GET /api/v1/healthcheck", () => {
  it("should return 200 when the API is running", async () => {
    const response = await request(app).get("/api/v1/healthcheck");

    expect(response.status).toBe(200);
  });

  it("does not keep the unversioned healthcheck route", async () => {
    const response = await request(app).get("/api/healthcheck");

    expect(response.status).toBe(404);
  });
});
