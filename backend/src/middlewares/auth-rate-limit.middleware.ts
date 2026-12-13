import { rateLimit } from "express-rate-limit";
import type { RequestHandler } from "express";

export const createAuthRateLimiter = (limit = 10, windowMs = 15 * 60 * 1_000): RequestHandler =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_request, response) => {
      response.status(429).json({
        error: {
          code: "RATE_LIMIT_EXCEEDED",
          message: "Too many authentication attempts. Try again later.",
        },
      });
    },
  });

export const registrationRateLimiter = createAuthRateLimiter(5);
export const loginRateLimiter = createAuthRateLimiter(10);
export const refreshRateLimiter = createAuthRateLimiter(30);
