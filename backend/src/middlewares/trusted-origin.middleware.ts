import type { RequestHandler } from "express";
import { environment } from "../config/env.config.js";
import { AppError } from "../utils/app-error.util.js";

const trustedOrigin = new URL(environment.FRONTEND_ORIGIN).origin;

export const requireTrustedOrigin: RequestHandler = (request, _response, next) => {
  if (request.get("origin") !== trustedOrigin) {
    next(new AppError(403, "UNTRUSTED_ORIGIN", "This request origin is not allowed."));
    return;
  }

  next();
};
