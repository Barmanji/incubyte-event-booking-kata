import "dotenv/config";
import { z } from "zod";

const environmentSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(8000),
  DATABASE_URL: z.string().min(1),
  TEST_DATABASE_URL: z.string().min(1).optional(),
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
  ACCESS_TOKEN_SECRET: z.string().min(32),
  ACCESS_TOKEN_EXPIRY: z
    .string()
    .regex(/^[1-9]\d*[smhd]$/)
    .default("15m"),
  REFRESH_TOKEN_SECRET: z.string().min(32),
  REFRESH_TOKEN_EXPIRY: z
    .string()
    .regex(/^[1-9]\d*[smhd]$/)
    .default("7d"),
  ADMIN_NAME: z.string().trim().min(1).optional(),
  ADMIN_EMAIL: z.string().trim().email().optional(),
  ADMIN_PASSWORD: z.string().optional(),
  FRONTEND_ORIGIN: z.string().url().default("http://localhost:5173"),
});

const parsedEnvironment = environmentSchema.safeParse(process.env);

if (!parsedEnvironment.success) {
  throw new Error(
    `Invalid environment configuration: ${parsedEnvironment.error.issues.map((issue) => issue.path.join(".")).join(", ")}`,
  );
}

export const environment = parsedEnvironment.data;

if (environment.NODE_ENV === "test") {
  if (!environment.TEST_DATABASE_URL) {
    throw new Error("TEST_DATABASE_URL is required when NODE_ENV is test.");
  }

  if (
    new URL(environment.TEST_DATABASE_URL).pathname === new URL(environment.DATABASE_URL).pathname
  ) {
    throw new Error("TEST_DATABASE_URL must identify a database separate from DATABASE_URL.");
  }
}

export const activeDatabaseUrl =
  environment.NODE_ENV === "test" ? environment.TEST_DATABASE_URL! : environment.DATABASE_URL;

export const tokenIssuer = "incubyte-event-booking";
export const tokenAudience = "incubyte-event-booking-api";

export const expiryToMilliseconds = (expiry: string): number => {
  const match = /^([1-9]\d*)([smhd])$/.exec(expiry);
  if (!match) throw new Error("Token expiry must use a positive s, m, h, or d duration.");

  const units: Record<string, number> = { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000 };
  return Number(match[1]) * units[match[2]!];
};
