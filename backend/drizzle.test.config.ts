import "dotenv/config";
import { defineConfig } from "drizzle-kit";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const applicationDatabaseUrl = process.env.DATABASE_URL;

if (!testDatabaseUrl || !applicationDatabaseUrl) {
  throw new Error("TEST_DATABASE_URL and DATABASE_URL are required for test migrations.");
}

if (new URL(testDatabaseUrl).pathname === new URL(applicationDatabaseUrl).pathname) {
  throw new Error("Test migrations require a database separate from DATABASE_URL.");
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema/index.ts",
  out: "./src/db/migrations",
  dbCredentials: {
    url: testDatabaseUrl,
  },
});
