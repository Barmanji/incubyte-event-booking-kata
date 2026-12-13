import { randomUUID } from "node:crypto";
import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { AppError } from "../utils/app-error.util.js";
import { getPostgresError } from "../utils/postgres-error.util.js";

export const errorMiddleware: ErrorRequestHandler = (error, request, response, _next) => {
  if (error instanceof AppError) {
    response.status(error.statusCode).json({
      error: {
        code: error.code,
        message: error.message,
        ...(error.details === undefined ? {} : { details: error.details }),
      },
    });
    return;
  }

  if (error instanceof ZodError) {
    response.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "The request contains invalid fields.",
        details: error.issues.map(({ path, message }) => ({ path: path.join("."), message })),
      },
    });
    return;
  }

  if (typeof error === "object" && error !== null && "type" in error) {
    if (error.type === "entity.parse.failed" || error.type === "request.size.invalid") {
      response.status(400).json({
        error: { code: "INVALID_JSON", message: "The request body must contain valid JSON." },
      });
      return;
    }
    if (error.type === "entity.too.large") {
      response.status(413).json({
        error: { code: "PAYLOAD_TOO_LARGE", message: "The request body is too large." },
      });
      return;
    }
  }

  const requestId = randomUUID();
  const databaseError = getPostgresError(error);

  console.error(`[${requestId}] Unhandled API error`, {
    method: request.method,
    path: request.path,
    errorName: error instanceof Error ? error.name : typeof error,
    ...(typeof databaseError.code === "string" ? { databaseCode: databaseError.code } : {}),
    ...(typeof databaseError.constraint === "string"
      ? { databaseConstraint: databaseError.constraint }
      : {}),
  });

  response.status(500).json({
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: "An unexpected error occurred.",
      requestId,
    },
  });
};
