import { eq, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { users } from "../db/schema/users.schema.js";
import { AppError } from "../errors/app-error.js";
import type { RegisterUserInput } from "../validators/auth.validator.js";
import { hashPassword } from "../utils/password.util.js";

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
