import { afterEach, describe, expect, it, vi } from "vitest";
import { assertBenchmarkDatabase } from "../load-tests/scripts/database-safety.js";

afterEach(() => vi.unstubAllEnvs());

describe("benchmark database safety guard", () => {
  it("refuses non-benchmark database URLs before querying", async () => {
    vi.stubEnv("DATABASE_URL", "postgresql://localhost/event-booking-kata");
    vi.stubEnv("NODE_ENV", "development");
    const database = { execute: vi.fn() };

    await expect(assertBenchmarkDatabase(database as never)).rejects.toThrow(
      "expected database event_booking_bench",
    );
    expect(database.execute).not.toHaveBeenCalled();
  });

  it("refuses production mode even when the database URL is the benchmark database", async () => {
    vi.stubEnv("DATABASE_URL", "postgresql://localhost/event_booking_bench");
    vi.stubEnv("NODE_ENV", "production");
    const database = { execute: vi.fn() };

    await expect(assertBenchmarkDatabase(database as never)).rejects.toThrow("NODE_ENV=production");
    expect(database.execute).not.toHaveBeenCalled();
  });

  it("confirms the connected database after validating the URL", async () => {
    vi.stubEnv("DATABASE_URL", "postgresql://localhost/event_booking_bench");
    vi.stubEnv("NODE_ENV", "development");
    const database = {
      execute: vi.fn().mockResolvedValue({ rows: [{ database_name: "event_booking_bench" }] }),
    };

    await expect(assertBenchmarkDatabase(database as never)).resolves.toBeUndefined();
    expect(database.execute).toHaveBeenCalledOnce();
  });

  it("refuses a connection that landed in a different database", async () => {
    vi.stubEnv("DATABASE_URL", "postgresql://localhost/event_booking_bench");
    vi.stubEnv("NODE_ENV", "development");
    const database = {
      execute: vi.fn().mockResolvedValue({ rows: [{ database_name: "event-booking-kata" }] }),
    };

    await expect(assertBenchmarkDatabase(database as never)).rejects.toThrow(
      "connected to event-booking-kata",
    );
  });
});
