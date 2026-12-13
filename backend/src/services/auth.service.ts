import { and, eq, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { users } from "../db/schema/users.schema.js";
import { AppError } from "../utils/app-error.util.js";
import { getPostgresError } from "../utils/postgres-error.util.js";
import type { LoginUserInput, RegisterUserInput } from "../validators/auth.validator.js";
import { comparePassword, hashPassword } from "../utils/password.util.js";
import { expiryToMilliseconds, environment } from "../config/env.config.js";
import {
  generateAccessToken,
  generateRefreshToken,
  hashRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from "../utils/token.util.js";

const dummyPasswordHash = hashPassword("unregistered-user-password");

export const registerUser = async ({ name, email, password }: RegisterUserInput) => {
  const normalizedEmail = email.trim().toLowerCase();
  const passwordHash = await hashPassword(password);

  try {
    const [user] = await db
      .insert(users)
      .values({
        name: name.trim(),
        email: normalizedEmail,
        passwordHash,
        role: "USER",
      })
      .returning({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        createdAt: users.createdAt,
      });

    return user;
  } catch (error) {
    const databaseError = getPostgresError(error);
    if (databaseError.code === "23505" && databaseError.constraint === "users_email_unique") {
      throw new AppError(409, "EMAIL_ALREADY_EXISTS", "An account with this email already exists.");
    }

    throw error;
  }
};

export const getCurrentUser = async (userId: string) => {
  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) throw new AppError(401, "UNAUTHENTICATED", "A valid access token is required.");
  return user;
};

export const refreshAccessAndRefreshTokens = async (refreshToken: string) => {
  const { sub: userId } = verifyRefreshToken(refreshToken);
  const existingHash = hashRefreshToken(refreshToken);
  const nextRefreshToken = generateRefreshToken(userId);
  const nextHash = hashRefreshToken(nextRefreshToken);
  const [user] = await db
    .update(users)
    .set({
      refreshTokenHash: nextHash,
      updatedAt: new Date(),
    })
    .where(and(eq(users.id, userId), eq(users.refreshTokenHash, existingHash)))
    .returning({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      tokenVersion: users.tokenVersion,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
    });

  if (!user)
    throw new AppError(
      401,
      "INVALID_REFRESH_TOKEN",
      "The refresh token is invalid or has already been used.",
    );

  return {
    accessToken: generateAccessToken(userId, user.tokenVersion),
    refreshToken: nextRefreshToken,
    refreshTokenMaxAge: expiryToMilliseconds(environment.REFRESH_TOKEN_EXPIRY),
    user,
  };
};

const revokeUserTokens = async (
  userId: string,
  condition: ReturnType<typeof eq> | ReturnType<typeof and>,
) => {
  await db
    .update(users)
    .set({
      refreshTokenHash: null,
      tokenVersion: sql`${users.tokenVersion} + 1`,
      updatedAt: new Date(),
    })
    .where(and(eq(users.id, userId), condition));
};

export const logoutUser = async (
  refreshToken: string | undefined,
  accessToken?: string,
): Promise<void> => {
  if (refreshToken) {
    let userId: string;
    try {
      userId = verifyRefreshToken(refreshToken).sub;
    } catch (error) {
      if (error instanceof AppError && error.code === "INVALID_TOKEN") return;
      throw error;
    }

    await revokeUserTokens(userId, eq(users.refreshTokenHash, hashRefreshToken(refreshToken)));
    return;
  }

  if (!accessToken) return;

  let claims: ReturnType<typeof verifyAccessToken>;
  try {
    claims = verifyAccessToken(accessToken);
  } catch (error) {
    if (error instanceof AppError && error.code === "INVALID_TOKEN") return;
    throw error;
  }

  await revokeUserTokens(claims.sub, eq(users.tokenVersion, claims.tokenVersion!));
};

export const loginUser = async ({ email, password }: LoginUserInput) => {
  const normalizedEmail = email.trim().toLowerCase();
  const [user] = await db
    .select()
    .from(users)
    .where(sql`lower(${users.email}) = ${normalizedEmail}`)
    .limit(1);

  const passwordMatches = await comparePassword(
    password,
    user ? user.passwordHash : await dummyPasswordHash,
  );
  if (!user || !passwordMatches) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
  }

  const accessToken = generateAccessToken(user.id, user.tokenVersion);
  const refreshToken = generateRefreshToken(user.id);

  await db
    .update(users)
    .set({
      refreshTokenHash: hashRefreshToken(refreshToken),
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id));

  const {
    passwordHash: _passwordHash,
    refreshTokenHash: _refreshTokenHash,
    tokenVersion: _tokenVersion,
    ...safeUser
  } = user;
  return {
    accessToken,
    refreshToken,
    refreshTokenMaxAge: expiryToMilliseconds(environment.REFRESH_TOKEN_EXPIRY),
    user: safeUser,
  };
};
