import type { RequestHandler } from "express";
import { environment } from "../config/env.config.js";
import { AppError } from "../utils/app-error.util.js";

const trustedOrigin = new URL(environment.FRONTEND_ORIGIN).origin;

const getOrigin = (value: string | undefined): string | undefined => {
  if (!value) return undefined;
  try {
    return new URL(value).origin;
  } catch {
    return undefined;
  }
};

export const requireTrustedOrigin: RequestHandler = (request, _response, next) => {
  const origin = getOrigin(request.get("origin"));
  const requestOrigin = getOrigin(`${request.protocol}://${request.get("host") ?? ""}`);

  if (!origin || (origin !== trustedOrigin && origin !== requestOrigin)) {
    next(new AppError(403, "UNTRUSTED_ORIGIN", "This request origin is not allowed."));
    return;
  }

  next();
};
