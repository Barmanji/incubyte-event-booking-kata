import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../../src/app";

describe("GET /api/healthcheck", () => {
  it("should return 200 when the API is running", async () => {
    const response = await request(app).get("/api/healthcheck");

    expect(response.status).toBe(200);
  });
});
