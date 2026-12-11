import "dotenv/config";
import { z } from "zod";

const environmentSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(8000),
  DATABASE_URL: z.string().min(1),
  TEST_DATABASE_URL: z.string().min(1).optional(),
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
});

const parsedEnvironment = environmentSchema.safeParse(process.env);

if (!parsedEnvironment.success) {
  throw new Error(`Invalid environment configuration: ${parsedEnvironment.error.issues.map((issue) => issue.path.join(".")).join(", ")}`);
}

export const environment = parsedEnvironment.data;

if (environment.NODE_ENV === "test") {
  if (!environment.TEST_DATABASE_URL) {
    throw new Error("TEST_DATABASE_URL is required when NODE_ENV is test.");
  }

  if (new URL(environment.TEST_DATABASE_URL).pathname === new URL(environment.DATABASE_URL).pathname) {
    throw new Error("TEST_DATABASE_URL must identify a database separate from DATABASE_URL.");
  }
}

export const activeDatabaseUrl = environment.NODE_ENV === "test"
  ? environment.TEST_DATABASE_URL!
  : environment.DATABASE_URL;
