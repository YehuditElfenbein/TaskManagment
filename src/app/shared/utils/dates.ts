/** SQLite `datetime('now')` output: UTC without a zone marker, e.g. "2026-11-26 00:58:20". */
const SERVER_TIMESTAMP = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})(?:\.\d+)?$/;
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Parses a server timestamp as UTC. `new Date()` would read the SQLite format as local time
 * (or reject it in some browsers). Values that already carry a zone are parsed as-is.
 */
export function parseServerTimestamp(value: string | null | undefined): Date | null {
  if (!value) {
    return null;
  }
  const text = value.trim();
  const match = SERVER_TIMESTAMP.exec(text);
  if (match) {
    const [year, month, day, hours, minutes, seconds] = match.slice(1, 7).map(Number);
    return new Date(Date.UTC(year, month - 1, day, hours, minutes, seconds));
  }
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** Parses a calendar date "YYYY-MM-DD" as local midnight; null for empty or impossible dates. */
export function parseDateOnly(value: string | null | undefined): Date | null {
  if (!value) {
    return null;
  }
  const match = DATE_ONLY.exec(value.trim());
  if (!match) {
    return null;
  }
  const [year, month, day] = match.slice(1, 4).map(Number);
  // Set all parts at once on a neutral local date: the Date constructor would map years 0-99 to 1900-1999.
  const date = new Date(2000, 0, 1);
  date.setFullYear(year, month - 1, day);
  const isRealDate =
    date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
  return isRealDate ? date : null;
}

/** True when a "YYYY-MM-DD" date lies before the local calendar day of `today`. */
export function isPastDate(value: string | null | undefined, today: Date = new Date()): boolean {
  const date = parseDateOnly(value);
  if (!date) {
    return false;
  }
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return date.getTime() < startOfToday.getTime();
}
