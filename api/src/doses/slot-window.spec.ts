import { describe, expect, it } from "vitest";
import { formatLocalTime, getLocalDateAndHour, getSlotState } from "./slot-window.js";

// Nairobi is UTC+3 all year. So 05:00Z is 08:00 in Nairobi.
const at = (iso: string) => new Date(iso);

describe("getLocalDateAndHour", () => {
  it("reads the date and hour in Nairobi", () => {
    expect(getLocalDateAndHour(at("2026-12-02T05:00:00Z"))).toEqual({
      date: "2026-12-02",
      hour: 8,
    });
  });

  it("moves to the next day after 21:00 UTC", () => {
    expect(getLocalDateAndHour(at("2026-12-01T22:00:00Z"))).toEqual({
      date: "2026-12-02",
      hour: 1,
    });
  });

  it("reports midnight as hour 0", () => {
    expect(getLocalDateAndHour(at("2026-12-01T21:00:00Z"))).toEqual({
      date: "2026-12-02",
      hour: 0,
    });
  });

  it("throws for an invalid date", () => {
    expect(() => getLocalDateAndHour(new Date("not a date"))).toThrow(RangeError);
  });
});

describe("formatLocalTime", () => {
  it("formats the clock time in Nairobi", () => {
    expect(formatLocalTime(at("2026-12-02T05:15:00Z"))).toBe("08:15");
  });

  it("throws for an invalid date", () => {
    expect(() => formatLocalTime(new Date("nope"))).toThrow(RangeError);
  });
});

describe("getSlotState", () => {
  const base = { date: "2026-12-02", administered: false };

  it("returns ADMINISTERED when a record exists, even after the window", () => {
    expect(
      getSlotState({ ...base, slot: "MORNING", administered: true, now: at("2026-12-02T20:00:00Z") }),
    ).toBe("ADMINISTERED");
  });

  it("is PENDING before the morning window opens", () => {
    expect(getSlotState({ ...base, slot: "MORNING", now: at("2026-12-02T02:59:00Z") })).toBe("PENDING");
  });

  it("is DUE when the morning window opens at 06:00", () => {
    expect(getSlotState({ ...base, slot: "MORNING", now: at("2026-12-02T03:00:00Z") })).toBe("DUE");
  });

  it("is still DUE at 11:59", () => {
    expect(getSlotState({ ...base, slot: "MORNING", now: at("2026-12-02T08:59:00Z") })).toBe("DUE");
  });

  it("is MISSED when the morning window closes at 12:00", () => {
    expect(getSlotState({ ...base, slot: "MORNING", now: at("2026-12-02T09:00:00Z") })).toBe("MISSED");
  });

  it("makes the afternoon DUE at noon", () => {
    expect(getSlotState({ ...base, slot: "AFTERNOON", now: at("2026-12-02T09:00:00Z") })).toBe("DUE");
  });

  it("keeps the evening DUE at 23:59", () => {
    expect(getSlotState({ ...base, slot: "EVENING", now: at("2026-12-02T20:59:00Z") })).toBe("DUE");
  });

  it("marks the evening MISSED after midnight", () => {
    expect(getSlotState({ ...base, slot: "EVENING", now: at("2026-12-02T21:00:00Z") })).toBe("MISSED");
  });

  it("keeps a future date PENDING", () => {
    expect(
      getSlotState({ ...base, date: "2026-12-03", slot: "MORNING", now: at("2026-12-02T05:00:00Z") }),
    ).toBe("PENDING");
  });

  it("marks an unrecorded dose on a past date MISSED", () => {
    expect(
      getSlotState({ ...base, date: "2026-12-01", slot: "MORNING", now: at("2026-12-02T05:00:00Z") }),
    ).toBe("MISSED");
  });

  it("uses the Nairobi date, not the UTC date", () => {
    // 22:00 UTC on Dec 1 is 01:00 on Dec 2 in Nairobi.
    const now = at("2026-12-01T22:00:00Z");
    expect(getSlotState({ ...base, slot: "MORNING", now })).toBe("PENDING");
    expect(getSlotState({ ...base, date: "2026-12-01", slot: "EVENING", now })).toBe("MISSED");
  });

  it("respects a different time zone", () => {
    // 05:00 UTC is hour 5, before the morning window opens.
    expect(
      getSlotState({ ...base, slot: "MORNING", now: at("2026-12-02T05:00:00Z"), timeZone: "UTC" }),
    ).toBe("PENDING");
  });

  it("throws when now is invalid", () => {
    expect(() => getSlotState({ ...base, slot: "MORNING", now: new Date("nope") })).toThrow(RangeError);
  });
});
