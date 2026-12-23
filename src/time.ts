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
 *
 * The scan walks each candidate day on the local wall clock, so DST
 * transitions are handled per the documented contract: a wall time that does
 * not exist on a given day (spring-forward) resolves to the next day that
 * contains it, and an ambiguous wall time (fall-back) resolves to the next
 * occurrence that is still ahead — the earlier one when both are ahead, the
 * repeated one when the first has already passed.
 */
export function nextOccurrenceOfMinutesOfDay(minutesOfDay: number, now: number): number {
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);

  for (let dayOffset = 0; dayOffset < 2; dayOffset++) {
    const candidate = new Date(dayStart);
    candidate.setDate(candidate.getDate() + dayOffset);
    candidate.setMinutes(minutesOfDay);

    if (candidate.getHours() * 60 + candidate.getMinutes() !== minutesOfDay) continue;

    if (candidate.getTime() > now) return candidate.getTime();

    const repeated = new Date(candidate.getTime() + 60 * 60 * 1000);
    if (repeated.getHours() * 60 + repeated.getMinutes() === minutesOfDay && repeated.getTime() > now) {
      return repeated.getTime();
    }
  }

  throw new Error(`no occurrence of ${minutesOfDay} minutes past midnight within 2 days of ${now}`);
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