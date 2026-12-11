import express from "express";
import request from "supertest";
import { afterEach, expect, it, vi } from "vitest";
import { errorMiddleware } from "../../src/middlewares/error.middleware.js";

afterEach(() => vi.restoreAllMocks());

it("returns a trace reference and logs the internal cause for unexpected errors", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  const app = express();
  app.get("/failure", (_request, _response, next) => next(new Error("relation users does not exist")));
  app.use(errorMiddleware);

  const response = await request(app).get("/failure");

  expect(response.status).toBe(500);
  expect(response.body.error).toMatchObject({
    code: "INTERNAL_SERVER_ERROR",
    message: "An unexpected error occurred.",
    requestId: expect.any(String),
  });
  expect(response.body.error.requestId).toMatch(/^[0-9a-f-]{36}$/i);
  expect(log).toHaveBeenCalledWith(expect.stringContaining(response.body.error.requestId), expect.objectContaining({
    method: "GET",
    path: "/failure",
    message: "relation users does not exist",
  }));
  expect(JSON.stringify(response.body)).not.toContain("relation users does not exist");
});
