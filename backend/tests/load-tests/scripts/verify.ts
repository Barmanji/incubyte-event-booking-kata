import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { db, databasePool } from "../../../src/db/index.js";
import { assertBenchmarkDatabase } from "./database-safety.js";

interface Manifest {
  database: string;
  events: Record<string, string>;
  initialInventory: Record<string, number>;
  cancellableBookings: Array<{ userIndex: number; bookingId: string; eventCode: string }>;
}

interface BookingRow {
  id: string;
  quantity: number;
  status: "CONFIRMED" | "CANCELLED";
}

const manifestPath = fileURLToPath(new URL("../.runtime/manifest.json", import.meta.url));
const eventCodeByFixtureName: Record<string, string> = {
  highInventory: "LOAD-HIGH-INVENTORY",
  bookingRace: "LOAD-BOOKING-RACE",
  mixedInventory: "LOAD-MIXED-INVENTORY",
  cancellationRace: "LOAD-CANCELLATION-RACE",
};

const readSuccessfulSeatAdds = async (summaryPath?: string): Promise<number> => {
  if (!summaryPath) return 0;
  try {
    const summary = JSON.parse(await readFile(summaryPath, "utf8"));
    return Number(summary.metrics?.successful_seat_additions?.values?.count ?? 0);
  } catch {
    throw new Error("Cannot verify mixed inventory without the k6 summary JSON.");
  }
};

const readScenarioMetrics = async (summaryPath?: string) => {
  if (!summaryPath) return null;
  try {
    const summary = JSON.parse(await readFile(summaryPath, "utf8"));
    const count = (name: string): number => Number(summary.metrics?.[name]?.values?.count ?? 0);
    return {
      requests: count("operation_requests"),
      bookings: count("successful_bookings"),
      cancellations: count("successful_cancellations"),
      seatAdds: count("successful_seat_additions"),
      expectedRejections: count("expected_business_rejections"),
      unexpectedErrors: Number(summary.metrics?.unexpected_error_rate?.values?.fails ?? 0),
    };
  } catch {
    throw new Error("Cannot verify concurrency results without the k6 summary JSON.");
  }
};

const verify = async (): Promise<void> => {
  await assertBenchmarkDatabase(db);
  const [scenario = "general", summaryArgument] = process.argv.slice(2);
  const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as Manifest;
  if (manifest.database !== "event_booking_bench")
    throw new Error("Benchmark manifest does not identify the isolated benchmark database.");

  const successfulSeatAdds =
    scenario === "12-mixed-inventory-contention"
      ? await readSuccessfulSeatAdds(summaryArgument)
      : 0;
  const scenarioMetrics = scenario.startsWith("1")
    ? await readScenarioMetrics(summaryArgument)
    : null;
  const checks: Array<{
    eventCode: string;
    availableSeats: number;
    expectedSeats: number;
    confirmedTickets: number;
    cancelledTickets: number;
    passed: boolean;
  }> = [];

  for (const [fixtureName, eventCode] of Object.entries(eventCodeByFixtureName)) {
    const eventRows = await db.execute(sql`
      select e.available_seats, b.id, b.quantity, b.status
      from events e
      left join bookings b on b.event_id = e.id
      where e.event_code = ${eventCode}
    `);
    const rows = eventRows.rows as Array<{
      available_seats: number;
      id: string | null;
      quantity: number | null;
      status: "CONFIRMED" | "CANCELLED" | null;
    }>;
    if (rows.length === 0 || rows[0]!.available_seats === undefined)
      throw new Error(`Benchmark event ${eventCode} is missing.`);

    const availableSeats = Number(rows[0]!.available_seats);
    const fixtureBookingIds = new Set(
      manifest.cancellableBookings
        .filter((booking) => booking.eventCode === eventCode)
        .map((booking) => booking.bookingId),
    );
    const bookingsForEvent: BookingRow[] = rows
      .filter(
        (
          row,
        ): row is typeof row & {
          id: string;
          quantity: number;
          status: "CONFIRMED" | "CANCELLED";
        } => row.id !== null && row.quantity !== null && row.status !== null,
      )
      .map((row) => ({ id: row.id, quantity: Number(row.quantity), status: row.status }));
    let cancelledTickets = 0;
    let confirmedTicketsCreatedDuringRun = 0;
    for (const booking of bookingsForEvent) {
      if (fixtureBookingIds.has(booking.id)) {
        if (booking.status === "CANCELLED") cancelledTickets += booking.quantity;
      } else if (booking.status === "CANCELLED") {
        cancelledTickets += booking.quantity;
      } else {
        confirmedTicketsCreatedDuringRun += booking.quantity;
      }
    }

    const initialSeats = manifest.initialInventory[fixtureName];
    if (initialSeats === undefined)
      throw new Error(`Benchmark manifest is missing initial inventory for ${fixtureName}.`);
    const addedSeats = fixtureName === "mixedInventory" ? successfulSeatAdds : 0;
    const expectedSeats =
      initialSeats + cancelledTickets + addedSeats - confirmedTicketsCreatedDuringRun;
    checks.push({
      eventCode,
      availableSeats,
      expectedSeats,
      confirmedTickets: confirmedTicketsCreatedDuringRun,
      cancelledTickets,
      passed: availableSeats === expectedSeats && availableSeats >= 0,
    });
  }

  const negativeInventory = await db.execute(
    sql`select count(*)::int as count from events where available_seats < 0`,
  );
  const negativeInventoryCount = Number(negativeInventory.rows[0]?.count ?? 0);
  const concurrencyChecks =
    scenario === "10-concurrent-booking-1000-users"
      ? [
          {
            name: "booking race reaches database with expected outcomes",
            expected: {
              requests: 1_000,
              bookings: 100,
              expectedRejections: 900,
              unexpectedErrors: 0,
            },
            actual: scenarioMetrics,
            passed:
              scenarioMetrics?.requests === 1_000 &&
              scenarioMetrics.bookings === 100 &&
              scenarioMetrics.expectedRejections === 900 &&
              scenarioMetrics.unexpectedErrors === 0,
          },
        ]
      : scenario === "11-concurrent-cancellation"
        ? [
            {
              name: "concurrent cancellation restores a five-ticket booking once",
              expected: {
                requests: 100,
                cancellations: 1,
                expectedRejections: 99,
                unexpectedErrors: 0,
              },
              actual: scenarioMetrics,
              passed:
                scenarioMetrics?.requests === 100 &&
                scenarioMetrics.cancellations === 1 &&
                scenarioMetrics.expectedRejections === 99 &&
                scenarioMetrics.unexpectedErrors === 0,
            },
          ]
        : scenario === "12-mixed-inventory-contention"
          ? [
              {
                name: "mixed inventory scenario completes its planned operations",
                expected: {
                  requests: 1_000,
                  bookings: 333,
                  cancellations: 334,
                  seatAdds: 333,
                  unexpectedErrors: 0,
                },
                actual: scenarioMetrics,
                passed:
                  scenarioMetrics?.requests === 1_000 &&
                  scenarioMetrics.bookings === 333 &&
                  scenarioMetrics.cancellations === 334 &&
                  scenarioMetrics.seatAdds === 333 &&
                  scenarioMetrics.unexpectedErrors === 0,
              },
            ]
          : [];
  const report = {
    scenario,
    database: "event_booking_bench",
    checkedAt: new Date().toISOString(),
    successfulSeatAdds,
    negativeInventoryCount,
    inventoryChecks: checks,
    concurrencyChecks,
    passed:
      negativeInventoryCount === 0 &&
      checks.every((check) => check.passed) &&
      concurrencyChecks.every((check) => check.passed),
    note: "Seat calculations use fixture IDs and persisted booking state. Seat-add totals come from k6 successful response metrics.",
  };

  const reportDirectory = process.env.REPORT_DIR;
  if (reportDirectory) {
    const outputPath = resolve(reportDirectory, "database-verification.json");
    await mkdir(dirname(outputPath), { recursive: true });
    await writeFile(outputPath, `${JSON.stringify(report, null, 2)}\n`);
  }
  console.info(JSON.stringify(report, null, 2));
  if (!report.passed) process.exitCode = 1;
};

try {
  await verify();
} finally {
  await databasePool.end();
}
