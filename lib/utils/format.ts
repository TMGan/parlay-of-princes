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
 * Seasons and weeks
 *
 * A season is a calendar year in Eastern Time: it starts at Week 1 on January 1
 * and ends on December 31. Weeks run Monday to Sunday, except at the two ends of
 * a year. Three or fewer loose days there join the week next to them, so nobody
 * gets a full slip for a long weekend: 2027 opens with Fri Jan 1 to Sun Jan 10.
 *
 * Picks are stored with a running week count that never repeats across years
 * (53 is 2026 Week 53, 54 is 2027 Week 1). Show it with weekOf() or weekName().
 */
export const FIRST_SEASON = 2026;
const DAY_MS = 86400000;
const MAX_LOOSE_DAYS = 3;

/** First day of every week in a season, as UTC day stamps. */
const seasonStarts = new Map<number, number[]>();
function weekStarts(season: number): number[] {
  const known = seasonStarts.get(season);
  if (known) return known;
  const first = Date.UTC(season, 0, 1);
  const last = Date.UTC(season, 11, 31);
  const starts = [first];
  const daysToMonday = (8 - new Date(first).getUTCDay()) % 7 || 7;
  let monday = first + daysToMonday * DAY_MS;
  if (daysToMonday <= MAX_LOOSE_DAYS) monday += 7 * DAY_MS;
  for (; (last - monday) / DAY_MS + 1 > MAX_LOOSE_DAYS; monday += 7 * DAY_MS) starts.push(monday);
  seasonStarts.set(season, starts);
  return starts;
}

/** The running week counts a season covers. */
export function seasonWeeks(season: number): { first: number; last: number } {
  let first = 1;
  for (let y = FIRST_SEASON; y < season; y++) first += weekStarts(y).length;
  return { first, last: first + weekStarts(season).length - 1 };
}

/** Turn a running week count into its season and the week number players see. */
export function weekOf(count: number): { season: number; week: number } {
  let season = FIRST_SEASON;
  let week = Math.max(1, Math.trunc(count) || 1);
  while (week > weekStarts(season).length) {
    week -= weekStarts(season).length;
    season++;
  }
  return { season, week };
}

/** The season a moment falls in, by the Eastern calendar. */
export function seasonAt(dateInput: Date | string | number = new Date()): number {
  return Math.max(FIRST_SEASON, Number(todayET(new Date(dateInput)).slice(0, 4)));
}

/** True for a season that has started. */
export function isSeason(n: unknown): n is number {
  return Number.isInteger(n) && (n as number) >= FIRST_SEASON && (n as number) <= seasonAt();
}

/** "Week 3", or "Week 53, 2026" for a week from another season. */
export function weekName(count: number, now: Date = new Date()): string {
  const { season, week } = weekOf(count);
  return season === seasonAt(now) ? `Week ${week}` : `Week ${week}, ${season}`;
}

/** The last day of a week, as a UTC day stamp. */
export function weekEnd(count: number): number {
  const { season, week } = weekOf(count);
  const next = weekStarts(season)[week];
  return next === undefined ? Date.UTC(season, 11, 31) : next - DAY_MS;
}

/** The dates a week covers, e.g. "1/1/27–1/10/27". */
export function formatWeekRange(count: number): string {
  const { season, week } = weekOf(count);
  const fmt = (ms: number) => {
    const d = new Date(ms);
    return `${d.getUTCMonth() + 1}/${d.getUTCDate()}/${String(d.getUTCFullYear()).slice(-2)}`;
  };
  return `${fmt(weekStarts(season)[week - 1]!)}–${fmt(weekEnd(count))}`;
}

/** The running week count for a moment. */
export function getWeekNumber(dateInput: Date | string | number): number {
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) {
    return 0;
  }

  // Use the ET calendar day. Vercel runs in UTC, so 11 PM ET on a Sunday is already
  // Monday in UTC and would otherwise land in the next week.
  const [year, month, day] = todayET(date).split('-').map(Number) as [number, number, number];
  if (year < FIRST_SEASON) return 1;
  const today = Date.UTC(year, month - 1, day);
  const week = weekStarts(year).filter((start) => start <= today).length;
  return seasonWeeks(year).first + week - 1;
}

/**
 * The week a new pick counts for. Normally the current one, but a pick belongs to
 * the season its game is played in: a pick made on December 30 for a January 3
 * game goes on next season's Week 1 slip, so standings are final when the year ends.
 */
export function weekForPick(
  gameStart: Date,
  now: Date = new Date()
): { week: number; error?: undefined } | { week?: undefined; error: string } {
  const season = seasonAt(now);
  const gameSeason = seasonAt(gameStart);
  if (gameSeason < season) return { error: `That game was in the ${gameSeason} season, which is over` };
  if (gameSeason > season + 1) return { error: 'That game is too far away. Check the date and year' };
  return { week: gameSeason === season ? getWeekNumber(now) : seasonWeeks(gameSeason).first };
}
