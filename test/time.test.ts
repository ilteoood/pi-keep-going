import { describe, it, expect } from "vitest";
import { parseTimeOfDay, nextOccurrenceOfMinutesOfDay, resolveTimeOfDay } from "../src/time";

/** Fixed reference: 2026-12-23 12:00:00 local. */
const NOON = new Date(2026, 11, 23, 12, 0, 0, 0).getTime();

function localTime(year: number, month: number, day: number, hours: number, minutes: number): number {
  return new Date(year, month, day, hours, minutes, 0, 0).getTime();
}

describe("parseTimeOfDay", () => {
  it("parses both separators", () => {
    expect(parseTimeOfDay("19:30")).toBe(19 * 60 + 30);
    expect(parseTimeOfDay("19.30")).toBe(19 * 60 + 30);
    expect(parseTimeOfDay("0:05")).toBe(5);
    expect(parseTimeOfDay("23:59")).toBe(23 * 60 + 59);
  });

  it("rejects malformed or out-of-range input", () => {
    expect(parseTimeOfDay("")).toBeNull();
    expect(parseTimeOfDay("1930")).toBeNull();
    expect(parseTimeOfDay("19:3:00")).toBeNull();
    expect(parseTimeOfDay("24:00")).toBeNull();
    expect(parseTimeOfDay("12:60")).toBeNull();
    expect(parseTimeOfDay("1h30m")).toBeNull();
  });
});

describe("nextOccurrenceOfMinutesOfDay", () => {
  it("returns the same day when the time is still ahead", () => {
    expect(nextOccurrenceOfMinutesOfDay(19 * 60 + 30, NOON)).toBe(
      localTime(2026, 11, 23, 19, 30),
    );
  });

  it("rolls over to tomorrow when the time has passed", () => {
    expect(nextOccurrenceOfMinutesOfDay(9 * 60, NOON)).toBe(localTime(2026, 11, 24, 9, 0));
  });

  it("rolls over when the time equals now", () => {
    expect(nextOccurrenceOfMinutesOfDay(12 * 60, NOON)).toBe(localTime(2026, 11, 24, 12, 0));
  });
});

describe("resolveTimeOfDay", () => {
  it("combines parsing and resolution", () => {
    expect(resolveTimeOfDay("19.30", NOON)).toBe(localTime(2026, 11, 23, 19, 30));
    expect(resolveTimeOfDay("bogus", NOON)).toBeNull();
  });
});
