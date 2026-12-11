import { eq, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { users } from "../db/schema/users.schema.js";
import { AppError } from "../utils/app-error.util.js";
import type { LoginUserInput, RegisterUserInput } from "../validators/auth.validator.js";
import { comparePassword, hashPassword } from "../utils/password.util.js";
import { expiryToMilliseconds, environment } from "../config/env.config.js";
import { generateAccessToken, generateRefreshToken, hashRefreshToken } from "../utils/token.util.js";

export const registerUser = async ({ name, email, password }: RegisterUserInput) => {
  const normalizedEmail = email.trim().toLowerCase();
  const passwordHash = await hashPassword(password);

  try {
    const [user] = await db.insert(users).values({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: "USER",
    }).returning({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      createdAt: users.createdAt,
    });

    return user;
  } catch (error) {
    if (
      typeof error === "object" && error !== null && "code" in error && error.code === "23505" &&
      "constraint" in error && error.constraint === "users_email_unique"
    ) {
      throw new AppError(409, "EMAIL_ALREADY_EXISTS", "An account with this email already exists.");
    }

    throw error;
  }
};

export const loginUser = async ({ email, password }: LoginUserInput) => {
  const normalizedEmail = email.trim().toLowerCase();
  const [user] = await db.select().from(users).where(sql`lower(${users.email}) = ${normalizedEmail}`).limit(1);

  if (!user || !(await comparePassword(password, user.passwordHash))) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
  }

  const accessToken = generateAccessToken(user.id);
  const refreshToken = generateRefreshToken(user.id);

  await db.update(users).set({
    refreshTokenHash: hashRefreshToken(refreshToken),
    updatedAt: new Date(),
  }).where(eq(users.id, user.id));

  const { passwordHash: _passwordHash, refreshTokenHash: _refreshTokenHash, ...safeUser } = user;
  return {
    accessToken,
    refreshToken,
    refreshTokenMaxAge: expiryToMilliseconds(environment.REFRESH_TOKEN_EXPIRY),
    user: safeUser,
  };
};
