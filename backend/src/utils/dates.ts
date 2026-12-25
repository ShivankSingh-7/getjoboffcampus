export const SITE_TIMEZONE = 'Asia/Kolkata';

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/**
 * Formats a Date as YYYY-MM-DD in the specified timezone (defaults to Asia/Kolkata).
 */
export function toDateKeyInTz(date: Date, timeZone = SITE_TIMEZONE): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(date);
}

/**
 * Returns the UTC Date representing the end of the given YYYY-MM-DD date in Asia/Kolkata
 * (23:59:59.999+05:30).
 */
export function endOfDateInIST(dateStr: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) {
    const parsed = new Date(dateStr);
    if (Number.isNaN(parsed.getTime())) {
      throw new Error(`Invalid date string: ${dateStr}`);
    }
    return parsed;
  }
  const [, year, month, day] = match;
  return new Date(`${year}-${month}-${day}T23:59:59.999+05:30`);
}

/**
 * Returns the UTC Date representing the start of the given YYYY-MM-DD date in Asia/Kolkata.
 */
export function startOfDateInIST(dateStr: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) {
    const parsed = new Date(dateStr);
    if (Number.isNaN(parsed.getTime())) {
      throw new Error(`Invalid date string: ${dateStr}`);
    }
    return parsed;
  }
  const [, year, month, day] = match;
  return new Date(`${year}-${month}-${day}T00:00:00.000+05:30`);
}

/**
 * Parses a deadline input which may be either a date-only string (YYYY-MM-DD)
 * interpreted as inclusive end-of-day in Asia/Kolkata, or an explicit ISO datetime with timezone.
 */
export function parseDeadlineInput(input: string): { deadlineAt: Date; dateOnly: boolean } {
  const trimmed = input.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return { deadlineAt: endOfDateInIST(trimmed), dateOnly: true };
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error('Invalid deadline date');
  }
  return { deadlineAt: parsed, dateOnly: false };
}

/**
 * Computes whole calendar day difference (targetDate - nowDate) in Asia/Kolkata.
 */
export function calendarDaysUntilInIST(target: Date, now: Date): number {
  const targetKey = toDateKeyInTz(target, SITE_TIMEZONE);
  const nowKey = toDateKeyInTz(now, SITE_TIMEZONE);
  const targetUtc = Date.parse(`${targetKey}T00:00:00.000Z`);
  const nowUtc = Date.parse(`${nowKey}T00:00:00.000Z`);
  return Math.round((targetUtc - nowUtc) / (24 * 60 * 60 * 1000));
}

/**
 * Returns YYYY-MM-DD representing today in Asia/Kolkata shifted by offsetDays.
 */
export function getISTDateOffsetKey(now: Date, offsetDays: number): string {
  const shifted = new Date(now.getTime() + offsetDays * 24 * 60 * 60 * 1000 + IST_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
