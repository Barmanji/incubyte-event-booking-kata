import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../src/app.js";

describe("API documentation", () => {
  it("documents the healthcheck in the OpenAPI JSON endpoint", async () => {
    const response = await request(app).get("/api/v1/docs.json");

    expect(response.status).toBe(200);
    expect(response.body.openapi).toMatch(/^3\./);
    expect(response.body.info.title).toBe("Incubyte Event Ticket Booking API");
    expect(response.body.paths["/api/v1/healthcheck"].get.responses["200"]).toBeDefined();
    expect(response.body.paths["/api/v1/auth/register"].post).toBeDefined();
    expect(response.body.paths["/api/v1/auth/login"].post).toBeDefined();
    expect(response.body.paths["/api/v1/auth/refresh"].post).toBeDefined();
    expect(response.body.paths["/api/v1/auth/logout"].post).toBeDefined();
    expect(response.body.paths["/api/v1/auth/logout"].post.responses["200"]).toBeDefined();
    expect(response.body.paths["/api/v1/auth/logout"].post.security).toEqual([
      {},
      { bearerAuth: [] },
    ]);
    expect(response.body.paths["/api/v1/auth/me"].get.security).toEqual([{ bearerAuth: [] }]);
    expect(response.body.paths["/api/v1/auth/me"].get.description).toContain("Authorize");
    expect(response.body.paths["/api/v1/events"].get.security).toEqual([{ bearerAuth: [] }]);
    expect(response.body.paths["/api/v1/events"].post.security).toEqual([{ bearerAuth: [] }]);
    expect(response.body.paths["/api/v1/events/{id}/book"].post.security).toEqual([
      { bearerAuth: [] },
    ]);
    expect(
      response.body.paths["/api/v1/events/{id}/book"].post.requestBody.content["application/json"]
        .schema.required,
    ).toEqual(["tickets"]);
    expect(response.body.paths["/api/v1/events/{id}/add-seats"].post.security).toEqual([
      { bearerAuth: [] },
    ]);
    expect(response.body.paths["/api/v1/bookings/me"].get.security).toEqual([{ bearerAuth: [] }]);
    expect(response.body.paths["/api/v1/bookings/{id}/cancel"].post.security).toEqual([
      { bearerAuth: [] },
    ]);
  });

  it("serves the interactive Swagger UI", async () => {
    const landingResponse = await request(app).get("/api/v1/docs");

    expect(landingResponse.status).toBe(301);
    expect(landingResponse.headers.location).toBe("/api/v1/docs/");

    const uiResponse = await request(app).get(landingResponse.headers.location);

    expect(uiResponse.status).toBe(200);
    expect(uiResponse.text).toContain("Swagger UI");
  });

  it("does not advertise the old unversioned documentation URLs", async () => {
    const [uiResponse, jsonResponse] = await Promise.all([
      request(app).get("/api/docs"),
      request(app).get("/api/docs.json"),
    ]);

    expect(uiResponse.status).toBe(404);
    expect(jsonResponse.status).toBe(404);
  });

  it("returns a successful healthcheck response", async () => {
    const response = await request(app).get("/api/v1/healthcheck");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });
});
