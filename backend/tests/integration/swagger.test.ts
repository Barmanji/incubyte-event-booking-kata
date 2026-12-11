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
    expect(response.body.paths["/api/auth/register"].post).toBeDefined();
    expect(response.body.paths["/api/auth/login"].post).toBeDefined();
    expect(response.body.paths["/api/auth/refresh"].post).toBeDefined();
    expect(response.body.paths["/api/auth/logout"].post).toBeDefined();
    expect(response.body.paths["/api/auth/me"].get.security).toEqual([{ bearerAuth: [] }]);
    expect(response.body.paths["/api/events"].get.security).toEqual([{ bearerAuth: [] }]);
    expect(response.body.paths["/api/events"].post.security).toEqual([{ bearerAuth: [] }]);
    expect(response.body.paths["/api/events/{id}/book"].post.security).toEqual([{ bearerAuth: [] }]);
    expect(response.body.paths["/api/events/{id}/book"].post.requestBody.content["application/json"].schema.required).toEqual(["tickets"]);
    expect(response.body.paths["/api/events/{id}/add-seats"].post.security).toEqual([{ bearerAuth: [] }]);
    expect(response.body.paths["/api/bookings/me"].get.security).toEqual([{ bearerAuth: [] }]);
    expect(response.body.paths["/api/bookings/{id}/cancel"].post.security).toEqual([{ bearerAuth: [] }]);
  });

  it("serves the interactive Swagger UI", async () => {
    const landingResponse = await request(app).get("/api/docs");

    expect(landingResponse.status).toBe(301);
    expect(landingResponse.headers.location).toBe("/api/docs/");

    const uiResponse = await request(app).get(landingResponse.headers.location);

    expect(uiResponse.status).toBe(200);
    expect(uiResponse.text).toContain("Swagger UI");
  });

  it("returns a successful healthcheck response", async () => {
    const response = await request(app).get("/api/healthcheck");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });
});
