import { describe, expect, it } from "vitest";
import { formatMoney, multiplyMoney } from "./format";

describe("money formatting", () => {
  it("keeps exact paise when multiplying ticket prices", () => {
    expect(multiplyMoney("499.99", 3)).toBe("1499.97");
    expect(formatMoney("1499.97")).toBe("₹1,499.97");
  });
  it("handles free tickets and rejects invalid quantities", () => {
    expect(multiplyMoney("0.00", 2)).toBe("0.00");
    expect(() => multiplyMoney("10.00", 1.5)).toThrow();
  });
});
