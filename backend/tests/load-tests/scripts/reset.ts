import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { db, databasePool } from "../../../src/db/index.js";
import { assertBenchmarkDatabase } from "./database-safety.js";

const invalidatedManifestPath = fileURLToPath(
  new URL("../.runtime/manifest.json", import.meta.url),
);
const invalidatedFixturePath = fileURLToPath(new URL("../.runtime/fixture.json", import.meta.url));

const reset = async (): Promise<void> => {
  await assertBenchmarkDatabase(db);
  await db.transaction(async (transaction) => {
    await transaction.execute(sql`
      delete from bookings
      where user_id in (select id from users where email like 'loadtest.%@example.test')
         or event_id in (select id from events where event_code like 'LOAD-%')
    `);
    await transaction.execute(sql`delete from events where event_code like 'LOAD-%'`);
    await transaction.execute(sql`delete from users where email like 'loadtest.%@example.test'`);
  });

  await mkdir(dirname(invalidatedManifestPath), { recursive: true, mode: 0o700 });
  const invalidatedState = `${JSON.stringify({ invalidated: true, reason: "Benchmark data was reset. Reseed and prepare tokens before running k6." })}\n`;
  await writeFile(invalidatedManifestPath, invalidatedState, { mode: 0o600 });
  await writeFile(invalidatedFixturePath, invalidatedState, { mode: 0o600 });
  console.info(
    "Removed only the loadtest.* users, LOAD-* events, and associated bookings from event_booking_bench.",
  );
};

try {
  await reset();
} finally {
  await databasePool.end();
}
