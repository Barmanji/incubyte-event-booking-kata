import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../src/app.js";

describe("API error responses", () => {
  it("reports malformed JSON as a client error", async () => {
    const response = await request(app)
      .post("/api/v1/auth/register")
      .set("Content-Type", "application/json")
      .send("{bad-json");

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: { code: "INVALID_JSON", message: "The request body must contain valid JSON." },
    });
  });

  it("reports an oversized JSON body as a client error", async () => {
    const response = await request(app)
      .post("/api/v1/auth/register")
      .send({ name: "x".repeat(17_000) });

    expect(response.status).toBe(413);
    expect(response.body.error.code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("returns the standard JSON error shape for unknown routes", async () => {
    const response = await request(app).get("/api/v1/does-not-exist");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: { code: "ROUTE_NOT_FOUND", message: "The requested route was not found." },
    });
  });
});
