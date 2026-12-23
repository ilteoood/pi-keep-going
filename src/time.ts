/**
 * Time-of-day parsing for the `/kg` command.
 *
 * Accepts a 24-hour wall-clock time with either separator, e.g. `19:30` or
 * `19.30`, and resolves it against a reference time to the next occurrence of
 * that clock time (today when still ahead, otherwise tomorrow).
 */

const TIME_PATTERN = /^(\d{1,2})[:.](\d{2})$/;

/**
 * Parse a `HH:MM` or `HH.MM` time string into minutes past midnight, or
 * `null` when malformed or out of range. Hours must be 0-23, minutes 0-59.
 */
export function parseTimeOfDay(input: string): number | null {
  const match = TIME_PATTERN.exec(input.trim());
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;

  return hours * 60 + minutes;
}

/**
 * Resolve a minutes-past-midnight target to the next epoch-ms occurrence at or
 * after `now`: the same day when that clock time is still ahead, otherwise
 * tomorrow.
 */
export function nextOccurrenceOfMinutesOfDay(minutesOfDay: number, now: number): number {
  const target = new Date(now);
  target.setHours(0, 0, 0, 0);
  target.setMinutes(minutesOfDay);
  if (target.getTime() <= now) target.setDate(target.getDate() + 1);
  return target.getTime();
}

/**
 * Parse a time-of-day token and resolve it to the next occurrence after
 * `now`. Returns `null` when the token is not a valid time.
 */
export function resolveTimeOfDay(input: string, now: number): number | null {
  const minutesOfDay = parseTimeOfDay(input);
  if (minutesOfDay === null) return null;
  return nextOccurrenceOfMinutesOfDay(minutesOfDay, now);
}
