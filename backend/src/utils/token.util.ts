import { createHash, randomUUID } from "node:crypto";
import jwt, { type JwtPayload, type SignOptions } from "jsonwebtoken";
import { environment, tokenAudience, tokenIssuer } from "../config/env.config.js";
import { AppError } from "./app-error.util.js";

type TokenType = "access" | "refresh";
type VerifiedToken = JwtPayload & { sub: string; tokenType: TokenType; tokenVersion?: number };

const signToken = (userId: string, tokenType: TokenType, tokenVersion?: number): string => {
  const isRefresh = tokenType === "refresh";
  const options: SignOptions = {
    algorithm: "HS256",
    audience: tokenAudience,
    issuer: tokenIssuer,
    subject: userId,
    expiresIn: (isRefresh
      ? environment.REFRESH_TOKEN_EXPIRY
      : environment.ACCESS_TOKEN_EXPIRY) as SignOptions["expiresIn"],
    ...(isRefresh ? { jwtid: randomUUID() } : {}),
  };
  const secret = isRefresh ? environment.REFRESH_TOKEN_SECRET : environment.ACCESS_TOKEN_SECRET;
  return jwt.sign(
    { tokenType, ...(tokenType === "access" ? { tokenVersion } : {}) },
    secret,
    options,
  );
};

export const generateAccessToken = (userId: string, tokenVersion = 0): string =>
  signToken(userId, "access", tokenVersion);
export const generateRefreshToken = (userId: string): string => signToken(userId, "refresh");

const verifyToken = (token: string, tokenType: TokenType): VerifiedToken => {
  try {
    const isRefresh = tokenType === "refresh";
    const secret = isRefresh ? environment.REFRESH_TOKEN_SECRET : environment.ACCESS_TOKEN_SECRET;
    const payload = jwt.verify(token, secret, {
      algorithms: ["HS256"],
      audience: tokenAudience,
      issuer: tokenIssuer,
    });

    if (
      typeof payload === "string" ||
      payload.tokenType !== tokenType ||
      typeof payload.sub !== "string" ||
      (isRefresh && typeof payload.jti !== "string") ||
      (!isRefresh &&
        (!Number.isSafeInteger(payload.tokenVersion) || (payload.tokenVersion as number) < 0))
    ) {
      throw new Error("Invalid token claims");
    }

    return payload as VerifiedToken;
  } catch {
    throw new AppError(401, "INVALID_TOKEN", "The authentication token is invalid or expired.");
  }
};

export const verifyAccessToken = (token: string): VerifiedToken => verifyToken(token, "access");
export const verifyRefreshToken = (token: string): VerifiedToken => verifyToken(token, "refresh");

export const hashRefreshToken = (token: string): string =>
  createHash("sha256").update(token).digest("hex");
