import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../src/app.js";

describe("API documentation", () => {
  it("documents the healthcheck in the OpenAPI JSON endpoint", async () => {
    const response = await request(app).get("/api/docs.json");

    expect(response.status).toBe(200);
    expect(response.body.openapi).toMatch(/^3\./);
    expect(response.body.info.title).toBe("Incubyte Event Ticket Booking API");
    expect(response.body.paths["/api/healthcheck"].get.responses["200"]).toBeDefined();
  });

  it("serves the interactive Swagger UI", async () => {
    const response = await request(app).get("/api/docs/");

    expect(response.status).toBe(200);
    expect(response.text).toContain("Swagger UI");
  });

  it("returns a successful healthcheck response", async () => {
    const response = await request(app).get("/api/healthcheck");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });
});
