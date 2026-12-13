import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { requireTrustedOrigin } from "../../src/middlewares/trusted-origin.middleware.js";

const app = express();
app.post("/mutation", requireTrustedOrigin, (_request, response) => response.sendStatus(204));

describe("trusted Origin middleware", () => {
  it("allows the configured frontend and the API's same origin", async () => {
    const frontendOrigin = process.env.FRONTEND_ORIGIN ?? "http://localhost:5173";
    const frontendRequest = await request(app).post("/mutation").set("Origin", frontendOrigin);
    const apiRequest = await request(app)
      .post("/mutation")
      .set("Host", "api.example.test")
      .set("Origin", "http://api.example.test");

    expect(frontendRequest.status).toBe(204);
    expect(apiRequest.status).toBe(204);
  });

  it("rejects absent or unrelated origins", async () => {
    const missing = await request(app).post("/mutation");
    const untrusted = await request(app)
      .post("/mutation")
      .set("Host", "api.example.test")
      .set("Origin", "https://attacker.example");

    expect(missing.status).toBe(403);
    expect(untrusted.status).toBe(403);
  });
});
