import "dotenv/config";
import { afterAll, describe, expect, it } from "vitest";
import { createDatabase } from "../../src/db/index.js";

const databaseUrl = process.env.TEST_DATABASE_URL;
const applicationDatabaseUrl = process.env.DATABASE_URL;

if (!databaseUrl || !applicationDatabaseUrl) {
  throw new Error("TEST_DATABASE_URL and DATABASE_URL are required for database tests.");
}

const testDatabase = createDatabase(databaseUrl);

afterAll(async () => {
  await testDatabase.pool.end();
});

describe("test database configuration", () => {
  it("connects to a database separate from the application database", async () => {
    const testDatabaseName = new URL(databaseUrl).pathname;
    const applicationDatabaseName = new URL(applicationDatabaseUrl).pathname;

    expect(testDatabaseName).not.toBe(applicationDatabaseName);

    const result = await testDatabase.pool.query<{ database_name: string }>(
      "SELECT current_database() AS database_name",
    );

    expect(result.rows[0]?.database_name).toBe(testDatabaseName.slice(1));
  });
});
