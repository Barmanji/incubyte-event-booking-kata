import type { RequestHandler } from "express";
import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { users } from "../db/schema/users.schema.js";
import { AppError } from "../utils/app-error.util.js";
import { verifyAccessToken } from "../utils/token.util.js";

export const authenticate: RequestHandler = async (request, _response, next) => {
  const authorization = request.get("authorization");
  const match = authorization?.match(/^Bearer\s+([^\s]+)$/i);

  if (!match) {
    next(new AppError(401, "UNAUTHENTICATED", "A valid access token is required."));
    return;
  }

  try {
    const { sub: userId, tokenVersion } = verifyAccessToken(match[1]!);
    const [user] = await db
      .select({ id: users.id, role: users.role, tokenVersion: users.tokenVersion })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user || tokenVersion !== user.tokenVersion) {
      throw new AppError(401, "UNAUTHENTICATED", "A valid access token is required.");
    }

    request.authenticatedUser = {id: user.id,role: user.role}
    next();
  } catch (error) {
    next(error);
  }
};

export const requireAdmin: RequestHandler = (request, _response, next) => {
  if (!request.authenticatedUser) {
    next(new AppError(401, "UNAUTHENTICATED", "A valid access token is required."));
    return;
  }

  if (request.authenticatedUser.role !== "ADMIN") {
    next(new AppError(403, "FORBIDDEN", "Administrator access is required."));
    return;
  }

  next();
};
