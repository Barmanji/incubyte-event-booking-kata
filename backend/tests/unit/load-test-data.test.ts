import { describe, expect, it } from "vitest";
import {
  buildBenchmarkBookingPlan,
  buildBenchmarkEvents,
  buildBenchmarkUsernames,
  multiplyMoney,
} from "../load-tests/scripts/data.js";

describe("benchmark fixture definitions", () => {
  const now = new Date("2026-12-13T00:00:00.000Z");

  it("creates the requested user and event dataset sizes", () => {
    const usernames = buildBenchmarkUsernames();
    const events = buildBenchmarkEvents(now);

    expect(usernames).toHaveLength(2_000);
    expect(new Set(usernames).size).toBe(2_000);
    expect(events).toHaveLength(1_100);
    expect(events.filter((event) => event.startsAt > now)).toHaveLength(1_000);
    expect(events.filter((event) => event.startsAt <= now)).toHaveLength(100);
  });

  it("reserves deterministic event codes for benchmark workloads", () => {
    const codes = new Set(buildBenchmarkEvents(now).map((event) => event.eventCode));

    expect(codes.size).toBe(1_100);
    expect(codes).toContain("LOAD-HIGH-INVENTORY");
    expect(codes).toContain("LOAD-BOOKING-RACE");
    expect(codes).toContain("LOAD-MIXED-INVENTORY");
    expect(codes).toContain("LOAD-CANCELLATION-RACE");
  });

  it("builds 5,000 booking fixtures with one owned cancellation fixture per user", () => {
    const plan = buildBenchmarkBookingPlan(2_000);

    expect(plan).toHaveLength(5_000);
    expect(plan.filter((booking) => booking.cancellable)).toHaveLength(2_000);
    expect(plan.every((booking) => booking.userIndex >= 0 && booking.userIndex < 2_000)).toBe(true);
    expect(
      plan.every((booking) => Number.isSafeInteger(booking.tickets) && booking.tickets > 0),
    ).toBe(true);
    expect(plan.find((booking) => booking.userIndex === 0 && booking.cancellable)).toMatchObject({
      eventCode: "LOAD-CANCELLATION-RACE",
      tickets: 5,
      status: "CONFIRMED",
    });
  });

  it("multiplies monetary values in integer minor units", () => {
    expect(multiplyMoney("49.99", 1_234)).toBe("61687.66");
    expect(multiplyMoney("0.10", 3)).toBe("0.30");
  });
});
