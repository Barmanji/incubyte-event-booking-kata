import { sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

const BENCHMARK_DATABASE = "event_booking_bench";

export const assertBenchmarkDatabase = async (database: NodePgDatabase<any>): Promise<void> => {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("Refusing benchmark database access without DATABASE_URL.");
  if (process.env.NODE_ENV === "production")
    throw new Error("Refusing benchmark tooling with NODE_ENV=production.");

  let configuredDatabase: string;
  try {
    configuredDatabase = decodeURIComponent(new URL(databaseUrl).pathname.slice(1));
  } catch {
    throw new Error("Refusing benchmark database access because DATABASE_URL is invalid.");
  }

  if (configuredDatabase !== BENCHMARK_DATABASE) {
    throw new Error(`Refusing benchmark database access: expected database ${BENCHMARK_DATABASE}.`);
  }

  const result = await database.execute(sql`select current_database() as database_name`);
  const connectedDatabase = result.rows[0]?.database_name;
  if (connectedDatabase !== BENCHMARK_DATABASE) {
    throw new Error(
      `Refusing benchmark database access: connected to ${String(connectedDatabase)}.`,
    );
  }
};
