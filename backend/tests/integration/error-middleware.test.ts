import express from "express";
import request from "supertest";
import { afterEach, expect, it, vi } from "vitest";
import { errorMiddleware } from "../../src/middlewares/error.middleware.js";

afterEach(() => vi.restoreAllMocks());

it("returns a trace reference and logs safe database details without SQL parameters", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  const app = express();
  const databaseError = Object.assign(new Error("duplicate key violates unique constraint"), {
    code: "23505",
    constraint: "users_email_key",
  });
  const wrappedError = new Error(
    "Failed query: insert users params: test@example.com,$2b$12$private-hash",
    { cause: databaseError },
  );
  app.get("/failure", (_request, _response, next) => next(wrappedError));
  app.use(errorMiddleware);

  const response = await request(app).get("/failure");

  expect(response.status).toBe(500);
  expect(response.body.error).toMatchObject({
    code: "INTERNAL_SERVER_ERROR",
    message: "An unexpected error occurred.",
    requestId: expect.any(String),
  });
  expect(response.body.error.requestId).toMatch(/^[0-9a-f-]{36}$/i);
  expect(log).toHaveBeenCalledWith(
    expect.stringContaining(response.body.error.requestId),
    expect.objectContaining({
      method: "GET",
      path: "/failure",
      errorName: "Error",
      databaseCode: "23505",
      databaseConstraint: "users_email_key",
    }),
  );
  const logOutput = JSON.stringify(log.mock.calls);
  expect(logOutput).not.toContain("test@example.com");
  expect(logOutput).not.toContain("private-hash");
  expect(JSON.stringify(response.body)).not.toContain("private-hash");
});
