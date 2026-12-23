import { describe, it, expect } from "vitest";
import { parseKgCommand } from "../src/command";

const DEFAULT = "keep going";

/** Fixed reference: 2026-12-23 12:00:00 local. */
const NOW = new Date(2026, 11, 23, 12, 0, 0, 0).getTime();

function localTime(year: number, month: number, day: number, hours: number, minutes: number): number {
  return new Date(year, month, day, hours, minutes, 0, 0).getTime();
}

describe("parseKgCommand", () => {
  it("treats empty input as help", () => {
    expect(parseKgCommand("", DEFAULT, NOW)).toEqual({ kind: "help" });
    expect(parseKgCommand("   ", DEFAULT, NOW)).toEqual({ kind: "help" });
    expect(parseKgCommand("help", DEFAULT, NOW)).toEqual({ kind: "help" });
  });

  it("parses list and cancel subcommands", () => {
    expect(parseKgCommand("list", DEFAULT, NOW)).toEqual({ kind: "list" });
    expect(parseKgCommand("cancel", DEFAULT, NOW)).toEqual({ kind: "cancel" });
    // trailing tokens after a subcommand are ignored
    expect(parseKgCommand("list now", DEFAULT, NOW)).toEqual({ kind: "list" });
  });

  it("schedules a duration with default or custom message", () => {
    expect(parseKgCommand("40m", DEFAULT, NOW)).toEqual({
      kind: "schedule",
      fireAt: NOW + 2400 * 1000,
      message: "keep going",
    });
    expect(parseKgCommand("2h30m finish the migration", DEFAULT, NOW)).toEqual({
      kind: "schedule",
      fireAt: NOW + 9000 * 1000,
      message: "finish the migration",
    });
  });

  it("schedules at a time of day with either separator, same day when still ahead", () => {
    expect(parseKgCommand("19:30", DEFAULT, NOW)).toEqual({
      kind: "schedule",
      fireAt: localTime(2026, 11, 23, 19, 30),
      message: "keep going",
    });
    expect(parseKgCommand("19.30 standup", DEFAULT, NOW)).toEqual({
      kind: "schedule",
      fireAt: localTime(2026, 11, 23, 19, 30),
      message: "standup",
    });
  });

  it("rolls a past time of day over to tomorrow", () => {
    expect(parseKgCommand("09:00", DEFAULT, NOW)).toEqual({
      kind: "schedule",
      fireAt: localTime(2026, 11, 24, 9, 0),
      message: "keep going",
    });
    // exactly now rolls to tomorrow, never fires in the past
    const atNine = localTime(2026, 11, 23, 9, 0);
    expect(parseKgCommand("9:00", DEFAULT, atNine)).toEqual({
      kind: "schedule",
      fireAt: localTime(2026, 11, 24, 9, 0),
      message: "keep going",
    });
  });

  it("accepts midnight and boundary minutes", () => {
    expect(parseKgCommand("0:00", DEFAULT, NOW)).toEqual({
      kind: "schedule",
      fireAt: localTime(2026, 11, 24, 0, 0),
      message: "keep going",
    });
    expect(parseKgCommand("23:59", DEFAULT, NOW)).toEqual({
      kind: "schedule",
      fireAt: localTime(2026, 11, 23, 23, 59),
      message: "keep going",
    });
  });

  it("is case-insensitive for the subcommand token", () => {
    expect(parseKgCommand("LIST", DEFAULT, NOW)).toEqual({ kind: "list" });
    expect(parseKgCommand("Cancel it", DEFAULT, NOW)).toEqual({ kind: "cancel" });
  });

  it("returns an error for an invalid time or duration", () => {
    const result = parseKgCommand("xyz do stuff", DEFAULT, NOW);
    expect(result.kind).toBe("error");
    if (result.kind === "error") expect(result.reason).toContain("xyz");
  });

  it("rejects out-of-range times and malformed separators", () => {
    expect(parseKgCommand("24:00", DEFAULT, NOW).kind).toBe("error");
    expect(parseKgCommand("12:60", DEFAULT, NOW).kind).toBe("error");
    expect(parseKgCommand("19:3:00", DEFAULT, NOW).kind).toBe("error");
    expect(parseKgCommand("1930", DEFAULT, NOW).kind).toBe("error");
  });
});
