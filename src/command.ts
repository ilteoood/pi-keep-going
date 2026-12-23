import { parseDuration } from "./duration";
import { resolveTimeOfDay } from "./time";

/** Parsed `/kg` command, decoupled from any Pi context for unit testing. */
export type KgCommand =
  | { kind: "schedule"; fireAt: number; message: string }
  | { kind: "list" }
  | { kind: "cancel" }
  | { kind: "help" }
  | { kind: "error"; reason: string };

/**
 * Parse the raw argument string of `/kg`.
 *
 * Grammar: `<duration|time|list|cancel|help> [message...]`. An empty input is
 * treated as `help`. The first token is a subcommand, a duration (`40m`), or a
 * time of day (`19:30` or `19.30`); the remainder is the message (defaulting
 * to `defaultMessage`). Durations are resolved relative to `now`; times to the
 * next occurrence of that clock time.
 */
export function parseKgCommand(args: string, defaultMessage: string, now: number): KgCommand {
  const trimmed = args.trim();
  if (trimmed === "") return { kind: "help" };

  const [first, ...rest] = trimmed.split(/\s+/);
  const message = rest.join(" ").trim() || defaultMessage;

  switch (first.toLowerCase()) {
    case "help":
      return { kind: "help" };
    case "list":
      return { kind: "list" };
    case "cancel":
      return { kind: "cancel" };
  }

  const seconds = parseDuration(first);
  if (seconds !== null) {
    return { kind: "schedule", fireAt: now + seconds * 1000, message };
  }

  const fireAt = resolveTimeOfDay(first, now);
  if (fireAt !== null) {
    return { kind: "schedule", fireAt, message };
  }

  return {
    kind: "error",
    reason: `Invalid time or duration "${first}". Use e.g. 40m, 2h30m, 90s, 19:30, or 19.30.`,
  };
}
