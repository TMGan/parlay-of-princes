export type OddsFormat = "american" | "decimal";

/**
 * Convert a date + time entered as Eastern Time wall-clock values into a UTC ISO string.
 *
 * Problem this solves: `new Date("YYYY-MM-DDTHH:MM")` without a timezone suffix is
 * parsed as LOCAL time by the browser.  If the browser is not in ET, any game start
 * time the AI returns (which is always ET) will be stored with the wrong UTC offset.
 *
 * Algorithm (handles both EST −5 and EDT −4 automatically via IANA database):
 *  1. Treat the ET values as if they were UTC ("fake UTC").
 *  2. Format that fake-UTC instant in ET to see what ET clock it actually represents.
 *  3. The difference between step-1 and step-2 is the ET UTC offset at that moment.
 *  4. Add the offset back → true UTC.
 *
 * @param dateStr "YYYY-MM-DD"
 * @param timeStr "HH:MM"
 * @returns ISO 8601 UTC string, e.g. "2026-06-05T23:08:00.000Z"
 */
export function etWallClockToISO(dateStr: string, timeStr: string): string {
  // Step 1 — fake UTC: treat the ET clock values as if they were already UTC
  const fakeUTC = new Date(`${dateStr}T${timeStr}:00Z`);
  if (Number.isNaN(fakeUTC.getTime())) return new Date(0).toISOString();

  // Step 2 — what ET wall clock does this fake-UTC instant correspond to?
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(fakeUTC);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  const etAsUTC = new Date(
    `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:00Z`
  );

  // Step 3 — offset in ms (e.g. 4 h for EDT, 5 h for EST)
  const offsetMs = fakeUTC.getTime() - etAsUTC.getTime();

  // Step 4 — true UTC = fake UTC + offset
  return new Date(fakeUTC.getTime() + offsetMs).toISOString();
}

const DEFAULT_LOCALE = "en-US";

// ─── Eastern Time helpers ────────────────────────────────────────────────────
// All user-facing dates and times in the app are displayed in ET so that
// everyone sees the same clock regardless of where they are.
const ET = 'America/New_York';

/** Today's date in ET as "YYYY-MM-DD". */
export function todayET(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ET, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** The ET calendar date of an instant, as "YYYY-MM-DD". */
export function dateET(dateInput: Date | string | number): string {
  return todayET(new Date(dateInput));
}

/**
 * Bet slips usually print "Sun Dec 13" with no year, so a scanned date can come
 * back in the wrong year (2024 or 2025 for a game this week). Keep the month,
 * day and time, and pick the year that puts the game closest to today
 * (Jan 27 scanned in December means next January; Dec 13 scanned on Dec 18
 * means this December).
 *
 * @param wallClock "YYYY-MM-DDTHH:MM" in ET
 * @returns the same shape with the year corrected
 */
export function fixScannedGameYear(wallClock: string, now: Date = new Date()): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})(T\d{2}:\d{2})$/.exec(wallClock);
  if (!m) return wallClock;
  const [, , month, day, time] = m;
  const [ty, tm, td] = todayET(now).split('-').map(Number) as [number, number, number];
  const today = Date.UTC(ty, tm - 1, td);
  let best = ty;
  let bestGap = Infinity;
  for (const year of [ty - 1, ty, ty + 1]) {
    const gap = Math.abs(Date.UTC(year, Number(month) - 1, Number(day)) - today);
    if (gap < bestGap) {
      best = year;
      bestGap = gap;
    }
  }
  return `${best}-${month}-${day}${time}`;
}

/** How far in the past a game may start and still be accepted on a new or edited pick. */
export const MAX_GAME_AGE_MS = 4 * 86400000;

/**
 * Format a date-only string in ET, e.g. "May 28, 2026".
 * Pass custom Intl options to adjust the fields shown.
 */
export function formatDateET(
  dateInput: Date | string | number,
  options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }
): string {
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return 'Invalid date';
  return new Intl.DateTimeFormat(DEFAULT_LOCALE, { ...options, timeZone: ET }).format(date);
}

/**
 * Format a time-only string in ET, e.g. "8:00 PM".
 */
export function formatTimeET(dateInput: Date | string | number): string {
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return 'Invalid time';
  return new Intl.DateTimeFormat(DEFAULT_LOCALE, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: ET,
  }).format(date);
}

/**
 * Format a combined date-time string in ET, e.g. "May 28, 8:00 PM".
 */
export function formatDateTimeET(dateInput: Date | string | number): string {
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return 'Invalid date';
  return new Intl.DateTimeFormat(DEFAULT_LOCALE, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: ET,
  }).format(date);
}

export function formatOdds(value: number, format: OddsFormat = "american"): string {
  if (!Number.isFinite(value)) {
    return "N/A";
  }

  if (format === "decimal") {
    return value.toFixed(2);
  }

  const odds = Math.round(value);
  return odds > 0 ? `+${odds}` : `${odds}`;
}

export function formatDate(
  dateInput: Date | string | number,
  locale: string = DEFAULT_LOCALE,
  options: Intl.DateTimeFormatOptions = {
    month: "short",
    day: "numeric",
    year: "numeric"
  }
): string {
  const date = new Date(dateInput);
  return Number.isNaN(date.getTime())
    ? "Invalid date"
    : new Intl.DateTimeFormat(locale, options).format(date);
}

export function formatPoints(points: number, precision = 0): string {
  if (!Number.isFinite(points)) {
    return "N/A";
  }

  // Plain number with thousands separators ("12,416"). No "+" sign: callers that
  // show points gained add it themselves, so totals never read as "+12416".
  return points.toLocaleString("en-US", {
    minimumFractionDigits: precision,
    maximumFractionDigits: precision
  });
}

/*
 * Weeks run Monday to Sunday in Eastern Time and keep counting across years:
 * week 1 is Mon Dec 29 2025 – Sun Jan 4 2026, so every 2026 week keeps the
 * number it always had, Dec 28 2026 – Jan 3 2027 is week 53, and January 2027
 * carries on from 54. Picks are looked up by week number alone, so numbers
 * must never repeat.
 */
const WEEK_ONE_MONDAY_UTC = Date.UTC(2025, 11, 29);
const DAY_MS = 86400000;

/**
 * Returns the Mon–Sun date range string for a given week number, e.g. "12/14/26–12/20/26".
 */
export function formatWeekRange(weekNumber: number): string {
  const start = new Date(WEEK_ONE_MONDAY_UTC + (weekNumber - 1) * 7 * DAY_MS);
  const end = new Date(start.getTime() + 6 * DAY_MS);
  const fmt = (d: Date) => `${d.getUTCMonth() + 1}/${d.getUTCDate()}/${String(d.getUTCFullYear()).slice(-2)}`;
  return `${fmt(start)}–${fmt(end)}`;
}

export function getWeekNumber(dateInput: Date | string | number): number {
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) {
    return 0;
  }

  // Use the ET calendar day. Vercel runs in UTC, so 11 PM ET on a Sunday is already
  // Monday in UTC and would otherwise land in the next week.
  const [year, month, day] = todayET(date).split('-').map(Number) as [number, number, number];
  const days = Math.round((Date.UTC(year, month - 1, day) - WEEK_ONE_MONDAY_UTC) / DAY_MS);
  return Math.max(1, Math.floor(days / 7) + 1);
}
