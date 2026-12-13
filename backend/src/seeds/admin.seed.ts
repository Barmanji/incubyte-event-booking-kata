import { eq, sql } from "drizzle-orm";
import { environment } from "../config/env.config.js";
import { db, databasePool } from "../db/index.js";
import { users } from "../db/schema/users.schema.js";
import { AppError } from "../utils/app-error.util.js";
import { hashPassword } from "../utils/password.util.js";

export interface AdministratorSeedInput {
  name: string;
  email: string;
  password: string;
}

export const seedAdministrator = async (
  input: AdministratorSeedInput,
): Promise<"created" | "already_admin"> => {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  if (!name || Buffer.byteLength(input.password, "utf8") > 72 || input.password.length < 8) {
    throw new AppError(
      400,
      "INVALID_ADMIN_SEED",
      "Administrator seed values do not meet validation requirements.",
    );
  }

  const [existing] = await db
    .select({ id: users.id, role: users.role })
    .from(users)
    .where(sql`lower(${users.email}) = ${email}`)
    .limit(1);

  if (existing) {
    if (existing.role === "ADMIN") return "already_admin";
    throw new AppError(
      409,
      "ADMIN_SEED_CONFLICT",
      "The configured email belongs to a USER. Review the account manually before seeding.",
    );
  }

  const passwordHash = await hashPassword(input.password);
  const [created] = await db
    .insert(users)
    .values({
      name,
      email,
      passwordHash,
      role: "ADMIN",
    })
    .onConflictDoNothing()
    .returning({ id: users.id });

  if (created) return "created";

  const [racedUser] = await db
    .select({ role: users.role })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (racedUser?.role === "ADMIN") return "already_admin";
  throw new AppError(
    409,
    "ADMIN_SEED_CONFLICT",
    "The configured email belongs to a USER. Review the account manually before seeding.",
  );
};

const runSeed = async (): Promise<void> => {
  const { ADMIN_NAME: name, ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = environment;
  if (!name || !email || !password) {
    throw new Error(
      "ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD must be configured to run the administrator seed.",
    );
  }

  const result = await seedAdministrator({ name, email, password });
  console.info(
    result === "created"
      ? "Administrator account created."
      : "Administrator account already exists.",
  );
};

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    await runSeed();
  } catch (error) {
    console.error(
      error instanceof AppError ? `${error.code}: ${error.message}` : "Administrator seed failed.",
    );
    process.exitCode = 1;
  } finally {
    await databasePool.end();
  }
}
