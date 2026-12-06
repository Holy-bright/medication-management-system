import { describe, expect, it } from "vitest";
import { isRealDate } from "./dates.js";

describe("isRealDate", () => {
  it("accepts a real date", () => {
    expect(isRealDate("2026-12-05")).toBe(true);
  });

  it("accepts a leap day only in a leap year", () => {
    expect(isRealDate("2028-02-29")).toBe(true);
    expect(isRealDate("2026-02-29")).toBe(false);
  });

  it("rejects a month or day that does not exist", () => {
    expect(isRealDate("2026-13-45")).toBe(false);
    expect(isRealDate("2026-04-31")).toBe(false);
  });

  it("rejects text that is not shaped like a date", () => {
    expect(isRealDate("12/05/2026")).toBe(false);
    expect(isRealDate("")).toBe(false);
  });
});
