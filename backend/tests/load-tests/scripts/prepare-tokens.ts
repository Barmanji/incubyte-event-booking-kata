import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { db, databasePool } from "../../../src/db/index.js";
import { generateAccessToken } from "../../../src/utils/token.util.js";
import { assertBenchmarkDatabase } from "./database-safety.js";

interface BenchmarkManifest {
  database: string;
  users: Array<{ id: string; email: string }>;
  admin: { id: string; email: string };
  events: Record<string, string | undefined>;
  cancellableBookings: Array<{ userIndex: number; bookingId: string; eventCode: string }>;
  initialInventory: Record<string, number>;
  counts: Record<string, number>;
  seededAt: string;
}

const manifestPath = fileURLToPath(new URL("../.runtime/manifest.json", import.meta.url));
const fixturePath = fileURLToPath(new URL("../.runtime/fixture.json", import.meta.url));

const prepareTokens = async (): Promise<void> => {
  await assertBenchmarkDatabase(db);
  const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as BenchmarkManifest;
  if (manifest.database !== "event_booking_bench" || manifest.users.length !== 2_000) {
    throw new Error("Benchmark manifest is missing or has an unexpected database or user count.");
  }

  const cancellationByUser = new Map(
    manifest.cancellableBookings.map((booking) => [booking.userIndex, booking]),
  );
  const fixture = {
    database: manifest.database,
    generatedAt: new Date().toISOString(),
    counts: manifest.counts,
    events: manifest.events,
    initialInventory: manifest.initialInventory,
    admin: { ...manifest.admin, accessToken: generateAccessToken(manifest.admin.id) },
    users: manifest.users.map((user, userIndex) => ({
      ...user,
      accessToken: generateAccessToken(user.id),
      cancellableBookingId: cancellationByUser.get(userIndex)?.bookingId,
      cancellableEventCode: cancellationByUser.get(userIndex)?.eventCode,
    })),
  };

  await writeFile(fixturePath, `${JSON.stringify(fixture)}\n`, { mode: 0o600 });
  console.info(
    `Prepared access tokens for ${fixture.users.length} users and one administrator. Tokens are stored in the ignored local runtime directory.`,
  );
};

try {
  await prepareTokens();
} finally {
  await databasePool.end();
}
